package cn.tianhua.portal.permission.session;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import cn.tianhua.portal.permission.web.ApiException;
import cn.tianhua.portal.permission.web.ErrorCodes;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.mock.web.MockHttpSession;

/**
 * 会话服务测试：用内存仓库替换 JdbcTemplate，完全离线。
 */
class PortalSessionServiceTest {

    private static final Clock FIXED =
            Clock.fixed(Instant.parse("2026-06-01T00:00:00Z"), ZoneOffset.UTC);

    /** 可编程的仓库替身。 */
    static final class FakeRepository extends PortalSessionRepository {
        final Map<String, AccountRow> accounts = new HashMap<>();
        final Map<String, ContextRow> contexts = new HashMap<>();

        FakeRepository() {
            super(null);
        }

        @Override
        public Optional<AccountRow> findAccount(String accountId) {
            return Optional.ofNullable(accounts.get(accountId));
        }

        @Override
        public Optional<ContextRow> findContext(String contextId) {
            return Optional.ofNullable(contexts.get(contextId));
        }

        void putAccount(String id, String person, String status, long epoch) {
            accounts.put(id, new AccountRow(id, person, status, epoch));
        }

        void putContext(String id, String account, String person, String status,
                        LocalDateTime from, LocalDateTime to) {
            contexts.put(id, new ContextRow(id, account, person, status, from, to));
        }
    }

    private FakeRepository repository;
    private PortalSessionService service;

    @BeforeEach
    void setUp() {
        repository = new FakeRepository();
        service = new PortalSessionService(repository, FIXED);
        repository.putAccount("A-001", "P-001", "ACTIVE", 0);
        repository.putContext("C-001", "A-001", "P-001", "ACTIVE",
                LocalDateTime.parse("2026-01-01T00:00:00"), LocalDateTime.parse("2027-01-01T00:00:00"));
    }

    @Nested
    @DisplayName("建立登录态")
    class Establish {

        @Test
        @DisplayName("正常账号与上下文写入快照")
        void establishesSnapshot() {
            MockHttpSession session = new MockHttpSession();
            PortalSessionSnapshot snapshot = service.establish(session, "A-001", "P-001", "C-001");
            assertThat(snapshot.accountId()).isEqualTo("A-001");
            assertThat(snapshot.personId()).isEqualTo("P-001");
            assertThat(snapshot.contextId()).isEqualTo("C-001");
            assertThat(snapshot.authEpoch()).isZero();
            assertThat(service.read(session)).contains(snapshot);
        }

        @Test
        @DisplayName("账号不存在时拒绝")
        void unknownAccountRejected() {
            MockHttpSession session = new MockHttpSession();
            assertThatThrownBy(() -> service.establish(session, "A-404", "P-001", "C-001"))
                    .isInstanceOf(ApiException.class)
                    .satisfies(ex -> assertThat(((ApiException) ex).code())
                            .isEqualTo(ErrorCodes.AUTHENTICATION_REQUIRED));
        }

        @Test
        @DisplayName("账号非 ACTIVE 时拒绝")
        void inactiveAccountRejected() {
            repository.putAccount("A-002", "P-002", "SUSPENDED", 1);
            repository.putContext("C-002", "A-002", "P-002", "ACTIVE",
                    LocalDateTime.parse("2026-01-01T00:00:00"), LocalDateTime.parse("2027-01-01T00:00:00"));
            MockHttpSession session = new MockHttpSession();
            assertThatThrownBy(() -> service.establish(session, "A-002", "P-002", "C-002"))
                    .isInstanceOf(ApiException.class)
                    .satisfies(ex -> assertThat(((ApiException) ex).code())
                            .isEqualTo(ErrorCodes.ACCOUNT_NOT_ACTIVE));
        }

        @Test
        @DisplayName("person 与账号绑定不一致时拒绝")
        void personMismatchRejected() {
            MockHttpSession session = new MockHttpSession();
            assertThatThrownBy(() -> service.establish(session, "A-001", "P-999", "C-001"))
                    .isInstanceOf(ApiException.class)
                    .satisfies(ex -> assertThat(((ApiException) ex).code())
                            .isEqualTo(ErrorCodes.ACCESS_DENIED));
        }

        @Test
        @DisplayName("缺上下文时拒绝")
        void missingContextRejected() {
            MockHttpSession session = new MockHttpSession();
            assertThatThrownBy(() -> service.establish(session, "A-001", "P-001", "  "))
                    .isInstanceOf(ApiException.class)
                    .satisfies(ex -> assertThat(((ApiException) ex).code())
                            .isEqualTo(ErrorCodes.CONTEXT_NOT_PERMITTED));
        }

        @Test
        @DisplayName("上下文属于其他账号时拒绝")
        void foreignContextRejected() {
            repository.putAccount("A-003", "P-003", "ACTIVE", 0);
            repository.putContext("C-003", "A-003", "P-003", "ACTIVE",
                    LocalDateTime.parse("2026-01-01T00:00:00"), LocalDateTime.parse("2027-01-01T00:00:00"));
            MockHttpSession session = new MockHttpSession();
            assertThatThrownBy(() -> service.establish(session, "A-001", "P-001", "C-003"))
                    .isInstanceOf(ApiException.class)
                    .satisfies(ex -> assertThat(((ApiException) ex).code())
                            .isEqualTo(ErrorCodes.CONTEXT_NOT_PERMITTED));
        }

        @Test
        @DisplayName("上下文已过期时拒绝")
        void expiredContextRejected() {
            repository.putContext("C-OLD", "A-001", "P-001", "ACTIVE",
                    LocalDateTime.parse("2025-01-01T00:00:00"), LocalDateTime.parse("2025-12-31T00:00:00"));
            MockHttpSession session = new MockHttpSession();
            assertThatThrownBy(() -> service.establish(session, "A-001", "P-001", "C-OLD"))
                    .isInstanceOf(ApiException.class)
                    .satisfies(ex -> assertThat(((ApiException) ex).code())
                            .isEqualTo(ErrorCodes.CONTEXT_NOT_PERMITTED));
        }

        @Test
        @DisplayName("同一会话换号被拒绝，不做静默切号")
        void silentAccountSwitchRejected() {
            repository.putAccount("A-002", "P-002", "ACTIVE", 0);
            repository.putContext("C-002", "A-002", "P-002", "ACTIVE",
                    LocalDateTime.parse("2026-01-01T00:00:00"), LocalDateTime.parse("2027-01-01T00:00:00"));
            MockHttpSession session = new MockHttpSession();
            service.establish(session, "A-001", "P-001", "C-001");
            assertThatThrownBy(() -> service.establish(session, "A-002", "P-002", "C-002"))
                    .isInstanceOf(ApiException.class)
                    .satisfies(ex -> assertThat(((ApiException) ex).code())
                            .isEqualTo(ErrorCodes.AUTHENTICATION_REQUIRED));
        }
    }

    @Nested
    @DisplayName("每请求复核")
    class Require {

        @Test
        @DisplayName("上下文被停用后复核失败并销毁会话（修复 3）")
        void suspendedContextFailsAndInvalidates() {
            MockHttpSession session = new MockHttpSession();
            service.establish(session, "A-001", "P-001", "C-001");
            // 账号仍 ACTIVE、纪元未漂移，仅上下文被停用
            repository.putContext("C-001", "A-001", "P-001", "SUSPENDED",
                    LocalDateTime.parse("2026-01-01T00:00:00"), LocalDateTime.parse("2027-01-01T00:00:00"));
            assertThatThrownBy(() -> service.require(session))
                    .isInstanceOf(ApiException.class)
                    .satisfies(ex -> {
                        assertThat(((ApiException) ex).status()).isEqualTo(HttpStatus.FORBIDDEN);
                        assertThat(((ApiException) ex).code()).isEqualTo(ErrorCodes.CONTEXT_NOT_PERMITTED);
                    });
            assertThat(service.read(session)).isEmpty();
        }

        @Test
        @DisplayName("上下文过期后复核失败并销毁会话（修复 3）")
        void expiredContextFailsAndInvalidates() {
            MockHttpSession session = new MockHttpSession();
            service.establish(session, "A-001", "P-001", "C-001");
            repository.putContext("C-001", "A-001", "P-001", "ACTIVE",
                    LocalDateTime.parse("2026-01-01T00:00:00"), LocalDateTime.parse("2026-05-31T00:00:00"));
            assertThatThrownBy(() -> service.require(session))
                    .isInstanceOf(ApiException.class)
                    .satisfies(ex -> {
                        assertThat(((ApiException) ex).status()).isEqualTo(HttpStatus.FORBIDDEN);
                        assertThat(((ApiException) ex).code()).isEqualTo(ErrorCodes.CONTEXT_NOT_PERMITTED);
                        assertThat(((ApiException) ex).getMessage()).contains("expired");
                    });
            assertThat(service.read(session)).isEmpty();
        }

        @Test
        @DisplayName("上下文被删除后复核失败（修复 3）")
        void removedContextFails() {
            MockHttpSession session = new MockHttpSession();
            service.establish(session, "A-001", "P-001", "C-001");
            repository.contexts.remove("C-001");
            assertThatThrownBy(() -> service.require(session))
                    .isInstanceOf(ApiException.class)
                    .satisfies(ex -> assertThat(((ApiException) ex).code())
                            .isEqualTo(ErrorCodes.CONTEXT_NOT_PERMITTED));
        }

        @Test
        @DisplayName("上下文归属被改动后复核失败（修复 3）")
        void reownedContextFails() {
            MockHttpSession session = new MockHttpSession();
            service.establish(session, "A-001", "P-001", "C-001");
            // 归属被改到别的自然人
            repository.putContext("C-001", "A-001", "P-999", "ACTIVE",
                    LocalDateTime.parse("2026-01-01T00:00:00"), LocalDateTime.parse("2027-01-01T00:00:00"));
            assertThatThrownBy(() -> service.require(session))
                    .isInstanceOf(ApiException.class)
                    .satisfies(ex -> assertThat(((ApiException) ex).code())
                            .isEqualTo(ErrorCodes.CONTEXT_NOT_PERMITTED));
        }

        @Test
        @DisplayName("上下文仍有效时复核通过")
        void validContextPasses() {
            MockHttpSession session = new MockHttpSession();
            PortalSessionSnapshot snapshot = service.establish(session, "A-001", "P-001", "C-001");
            assertThat(service.require(session)).isEqualTo(snapshot);
        }

        @Test
        @DisplayName("无会话时返回未认证")
        void noSessionIsUnauthenticated() {
            assertThatThrownBy(() -> service.require(null))
                    .isInstanceOf(ApiException.class)
                    .satisfies(ex -> assertThat(((ApiException) ex).code())
                            .isEqualTo(ErrorCodes.AUTHENTICATION_REQUIRED));
        }

        @Test
        @DisplayName("会话为空时返回未认证")
        void emptySessionIsUnauthenticated() {
            MockHttpSession session = new MockHttpSession();
            assertThatThrownBy(() -> service.require(session))
                    .isInstanceOf(ApiException.class)
                    .satisfies(ex -> assertThat(((ApiException) ex).code())
                            .isEqualTo(ErrorCodes.AUTHENTICATION_REQUIRED));
        }

        @Test
        @DisplayName("正常会话复核通过")
        void activeSessionPasses() {
            MockHttpSession session = new MockHttpSession();
            PortalSessionSnapshot snapshot = service.establish(session, "A-001", "P-001", "C-001");
            assertThat(service.require(session)).isEqualTo(snapshot);
        }

        @Test
        @DisplayName("账号被停用后复核失败并销毁会话")
        void suspendedAccountFailsAndInvalidates() {
            MockHttpSession session = new MockHttpSession();
            service.establish(session, "A-001", "P-001", "C-001");
            repository.putAccount("A-001", "P-001", "SUSPENDED", 1);
            assertThatThrownBy(() -> service.require(session))
                    .isInstanceOf(ApiException.class)
                    .satisfies(ex -> assertThat(((ApiException) ex).code())
                            .isEqualTo(ErrorCodes.ACCOUNT_NOT_ACTIVE));
        }

        @Test
        @DisplayName("auth_epoch 漂移时复核失败")
        void authEpochDriftFails() {
            MockHttpSession session = new MockHttpSession();
            service.establish(session, "A-001", "P-001", "C-001");
            // 模拟触发器推进 auth_epoch
            repository.putAccount("A-001", "P-001", "ACTIVE", 5);
            assertThatThrownBy(() -> service.require(session))
                    .isInstanceOf(ApiException.class)
                    .satisfies(ex -> assertThat(((ApiException) ex).code())
                            .isEqualTo(ErrorCodes.AUTH_EPOCH_STALE));
        }

        @Test
        @DisplayName("账号被删除后复核失败")
        void disappearedAccountFails() {
            MockHttpSession session = new MockHttpSession();
            service.establish(session, "A-001", "P-001", "C-001");
            repository.accounts.remove("A-001");
            assertThatThrownBy(() -> service.require(session))
                    .isInstanceOf(ApiException.class)
                    .satisfies(ex -> assertThat(((ApiException) ex).code())
                            .isEqualTo(ErrorCodes.AUTHENTICATION_REQUIRED));
        }
    }

    @Nested
    @DisplayName("二次确认标记")
    class ReauthMarker {

        @Test
        @DisplayName("标记写入后可消费一次")
        void markerIsConsumedOnce() {
            MockHttpSession session = new MockHttpSession();
            service.markReauth(session);
            assertThat(service.consumeReauth(session)).isTrue();
            assertThat(service.consumeReauth(session)).isFalse();
        }

        @Test
        @DisplayName("无标记时消费返回 false")
        void noMarkerReturnsFalse() {
            assertThat(service.consumeReauth(new MockHttpSession())).isFalse();
            assertThat(service.consumeReauth(null)).isFalse();
        }
    }

    @Test
    @DisplayName("会话失效后读取按无快照处理")
    void invalidatedSessionReadsEmpty() {
        MockHttpSession session = new MockHttpSession();
        service.establish(session, "A-001", "P-001", "C-001");
        service.invalidate(session);
        assertThat(service.read(session)).isEmpty();
    }
}
