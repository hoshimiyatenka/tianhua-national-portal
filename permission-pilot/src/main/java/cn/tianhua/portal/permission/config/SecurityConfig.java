package cn.tianhua.portal.permission.config;

import cn.tianhua.portal.permission.security.PilotClientRegistrationFactory;
import cn.tianhua.portal.permission.security.PilotClientRegistrationRepository;
import cn.tianhua.portal.permission.security.PilotCsrfTokenRepository;
import cn.tianhua.portal.permission.security.PilotAuthorizationRequestResolver;
import cn.tianhua.portal.permission.security.PortalAuthFailureHandler;
import cn.tianhua.portal.permission.security.PortalAuthSuccessHandler;
import cn.tianhua.portal.permission.security.PortalJwtDecoderFactoryBean;
import cn.tianhua.portal.permission.security.PortalSessionFilter;
import cn.tianhua.portal.permission.session.PortalSessionRepository;
import cn.tianhua.portal.permission.session.PortalSessionService;
import java.time.Clock;
import java.util.UUID;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.oauth2.client.registration.ClientRegistration;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.security.oauth2.client.web.DefaultOAuth2AuthorizationRequestResolver;
import org.springframework.security.oauth2.client.web.OAuth2AuthorizationRequestResolver;
import org.springframework.security.oauth2.jwt.JwtDecoderFactory;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.web.csrf.CsrfFilter;
import org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter;
import org.springframework.security.web.util.matcher.AntPathRequestMatcher;
import org.springframework.util.StringUtils;

/**
 * 安全装配：单一 OIDC 模型（{@code oauth2Login} + Spring Session JDBC）。
 *
 * <p>刻意不引入历史 {@code bearer} 双链：本骨架只有「浏览器 + 服务端会话」这一条认证路径，
 * 少一条链路就少一处失效面。</p>
 */
@Configuration
public class SecurityConfig {

    public static final String LOGIN_PATH = "/api/v1/auth/start";
    public static final String LOGOUT_PATH = "/api/v1/session/logout";

    /**
     * OIDC 回调地址，与 Spring Security 默认的授权码回调路径保持一致。
     *
     * <p>不自造 {@code /api/v1/auth/callback}：{@code oauth2Login} 默认只监听
     * {@code /login/oauth2/code/{registrationId}}，自造路径若不额外配置
     * {@code redirectionEndpoint} 会导致回调 404/401，注册里的 redirectUri
     * 与实际监听路径也会不一致。</p>
     */
    public static final String REDIRECT_PATH = "/login/oauth2/code/pilot";

    /** 会话 Cookie 由 server.servlet.session.cookie.* 控制，这里只管安全策略。 */
    @Bean
    public SecurityFilterChain securityFilterChain(
            HttpSecurity http,
            PilotProperties properties,
            ObjectProvider<PortalSessionService> sessionServiceProvider) throws Exception {

        PortalSessionService sessionService = sessionServiceProvider.getIfAvailable();
        // Secure 标志来自 PILOT_COOKIE_SECURE，而不是 request.isSecure()（TLS 终止代理后不可靠）
        PilotCsrfTokenRepository csrf = new PilotCsrfTokenRepository(
                () -> UUID.randomUUID().toString(), properties.isCookieSecureEnabled());
        http.csrf(csrfConfigurer -> csrfConfigurer
                        .csrfTokenRepository(csrf)
                        .ignoringRequestMatchers(new AntPathRequestMatcher("/api/v1/health", "GET")))
                .addFilterAfter(new EagerCsrfCookieFilter(csrf), CsrfFilter.class)
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.IF_REQUIRED))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(new AntPathRequestMatcher("/api/v1/health", "GET")).permitAll()
                        .requestMatchers(LOGIN_PATH, REDIRECT_PATH).permitAll()
                        .requestMatchers("/error").permitAll()
                        .anyRequest().authenticated())
                .oauth2Login(oauth -> {
                            oauth.loginPage(LOGIN_PATH);
                            oauth.authorizationEndpoint(endpoint -> endpoint
                                    .authorizationRequestResolver(
                                            authorizationRequestResolver(clientRegistrationRepository(properties))));
                            // 显式声明回调路径，与 ClientRegistration 里的 redirectUri 对齐
                            oauth.redirectionEndpoint(redirect -> redirect.baseUri(REDIRECT_PATH));
                            if (sessionService != null) {
                                oauth.successHandler(authSuccessHandler(properties, sessionService));
                            }
                            oauth.failureHandler(new PortalAuthFailureHandler());
                        })
                .logout(logout -> logout.disable())
                .exceptionHandling(handling -> handling
                        .authenticationEntryPoint((request, response, exception) ->
                                writeJson(response, 401, "AUTHENTICATION_REQUIRED",
                                        "Authentication is required for this endpoint."))
                        .accessDeniedHandler((request, response, exception) ->
                                writeJson(response, 403, "ACCESS_DENIED", "Access to this resource is denied.")))
                .headers(headers -> headers
                        // HSTS：只对 HTTPS 请求下发，避免本地 http 联调被浏览器长期锁死
                        .httpStrictTransportSecurity(hsts -> hsts
                                .includeSubDomains(true)
                                .preload(true)
                                .maxAgeInSeconds(31_536_000))
                        .referrerPolicy(referrer -> referrer
                                .policy(ReferrerPolicyHeaderWriter.ReferrerPolicy.NO_REFERRER))
                        .frameOptions(frame -> frame.deny()))
                .httpBasic(AbstractHttpConfigurer::disable)
                .formLogin(AbstractHttpConfigurer::disable);

        if (sessionService != null) {
            http.addFilterBefore(new PortalSessionFilter(sessionService), UsernamePasswordAuthenticationFilter.class);
        }
        return http.build();
    }

    private static void writeJson(jakarta.servlet.http.HttpServletResponse response,
                                  int status, String code, String message) throws java.io.IOException {
        response.setStatus(status);
        response.setContentType("application/json");
        response.setCharacterEncoding("UTF-8");
        response.getWriter().write("{\"code\":\"" + code + "\",\"message\":\"" + message
                + "\",\"details\":[],\"correlationId\":\""
                + cn.tianhua.portal.permission.web.RequestCorrelationFilter.currentOrGenerate() + "\"}");
    }

    /** 授权请求解析器：包一层以注入 max_age=0。 */
    @Bean
    public OAuth2AuthorizationRequestResolver authorizationRequestResolver(
            ClientRegistrationRepository registrations) {
        DefaultOAuth2AuthorizationRequestResolver delegate =
                new DefaultOAuth2AuthorizationRequestResolver(registrations, "/oauth2/authorization");
        return new PilotAuthorizationRequestResolver(delegate);
    }

    /**
     * id_token 解码器工厂：必须注册成 Bean，否则运行期仍用 Spring 默认口径。
     *
     * <p>{@code OAuth2LoginConfigurer} 会在容器里按类型查找 {@code JwtDecoderFactory}，
     * 找到就注入给 {@code OidcAuthorizationCodeAuthenticationProvider}；找不到则自建
     * 解码器，使用默认的 5 分钟 JWKS 缓存与 60 秒时钟偏移，
     * 使 {@code pilot.oidc-clock-skew-seconds} 完全不生效。</p>
     */
    @Bean
    public JwtDecoderFactory<ClientRegistration> jwtDecoderFactory(PilotProperties properties) {
        return new PortalJwtDecoderFactoryBean(
                Clock.systemDefaultZone(),
                properties.clockSkewSeconds(),
                PortalJwtDecoderFactoryBean.DEFAULT_JWK_CACHE_TTL);
    }

    /** 登录成功处理器：校验 auth_time 后再建立门户会话。 */
    @Bean
    public PortalAuthSuccessHandler authSuccessHandler(PilotProperties properties, PortalSessionService sessionService) {
        return new PortalAuthSuccessHandler(Clock.systemDefaultZone(), properties.clockSkewSeconds(),
                (token, request, response) -> {
                    String accountId = token.getName();
                    Object personId = token.getPrincipal().getAttributes().get("person_id");
                    String contextId = (String) request.getSession(true).getAttribute("pilot.login.contextId");
                    sessionService.establish(request.getSession(true), accountId,
                            personId == null ? accountId : personId.toString(), contextId);
                    response.setStatus(302);
                    response.setHeader("Location", "/api/v1/session/me");
                });
    }

    /**
     * 客户端注册：来源由 pilot.* 决定，formal 模式启动期已完成必填校验，这里只做装配。
     *
     * <p>dev 模式允许缺 OIDC 配置：此时不注册客户端，{@code oauth2Login} 的授权端点在
     * 被访问时才报错，健康检查与会话接口仍可联调。</p>
     */
    @Bean
    public ClientRegistrationRepository clientRegistrationRepository(PilotProperties properties) {
        if (properties.isDevMode() && !StringUtils.hasText(properties.oidcIssuer())
                && !StringUtils.hasText(properties.oidcAuthorizationUri())) {
            return new PilotClientRegistrationRepository(null);
        }
        String issuer = properties.oidcIssuer();
        String redirect = trimTrailingSlash(properties.publicBaseUrl()) + REDIRECT_PATH;
        PilotClientRegistrationFactory.EndpointOverrides overrides =
                new PilotClientRegistrationFactory.EndpointOverrides(
                        issuer,
                        properties.oidcAudience(),
                        properties.oidcSecret(),
                        redirect,
                        "openid profile",
                        properties.isDiscoveryEnabled(),
                        properties.oidcAuthorizationUri(),
                        properties.oidcTokenUri(),
                        properties.oidcJwksUri(),
                        properties.oidcUserinfoUri());
        ClientRegistration registration = PilotClientRegistrationFactory.build(overrides);
        return new PilotClientRegistrationRepository(registration);
    }

    /** 会话服务：与仓库同生命周期。 */
    @Bean
    public PortalSessionService portalSessionService(ObjectProvider<JdbcTemplate> jdbcTemplateProvider) {
        JdbcTemplate jdbcTemplate = jdbcTemplateProvider.getIfAvailable();
        if (jdbcTemplate == null) {
            // 无数据源（例如纯单测上下文）时给出空实现，避免整个上下文装配失败
            return new PortalSessionService(new PortalSessionRepository(null));
        }
        return new PortalSessionService(new PortalSessionRepository(jdbcTemplate));
    }

    private static String trimTrailingSlash(String value) {
        if (!StringUtils.hasText(value)) {
            return "";
        }
        return value.endsWith("/") ? value.substring(0, value.length() - 1) : value;
    }

    /** 把 CSRF 令牌放进请求属性，并在首次请求时立即下发 Cookie（eager）。 */
    static class EagerCsrfCookieFilter extends org.springframework.web.filter.OncePerRequestFilter {

        private final PilotCsrfTokenRepository repository;

        EagerCsrfCookieFilter(PilotCsrfTokenRepository repository) {
            this.repository = repository;
        }

        @Override
        protected void doFilterInternal(jakarta.servlet.http.HttpServletRequest request,
                                        jakarta.servlet.http.HttpServletResponse response,
                                        jakarta.servlet.FilterChain chain)
                throws jakarta.servlet.ServletException, java.io.IOException {
            Object attribute = request.getAttribute(org.springframework.security.web.csrf.CsrfToken.class.getName());
            if (attribute instanceof org.springframework.security.web.csrf.CsrfToken token) {
                request.setAttribute("pilot.csrf-token", token.getToken());
                // 前端第一次需要 CSRF 时就能从 Cookie 读到值，不必先被 403 教一次
                if (!response.isCommitted()) {
                    repository.saveToken(token, request, response);
                }
            }
            chain.doFilter(request, response);
        }
    }
}
