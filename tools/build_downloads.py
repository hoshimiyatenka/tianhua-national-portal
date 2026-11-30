#!/usr/bin/env python3
"""Generate the static download registry from downloads/manifest.json."""

from __future__ import annotations

import json
from pathlib import Path, PurePosixPath
import re

ROOT = Path(__file__).resolve().parents[1]
DOWNLOADS = ROOT / "downloads"
MANIFEST = DOWNLOADS / "manifest.json"
OUTPUT = ROOT / "assets" / "downloads-data.js"


def require(condition: bool, message: str) -> None:
    if not condition:
        raise ValueError(message)


def build() -> dict:
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8-sig"))
    require(manifest.get("schemaVersion") == 1, "downloads/manifest.json: schemaVersion must be 1")
    categories = manifest.get("categories")
    documents = manifest.get("documents")
    require(isinstance(categories, list) and categories, "downloads/manifest.json: categories must be a non-empty list")
    require(isinstance(documents, list), "downloads/manifest.json: documents must be a list")

    category_ids: set[str] = set()
    for category in categories:
        category_id = category.get("id")
        require(isinstance(category_id, str) and re.fullmatch(r"[a-z0-9][a-z0-9-]*", category_id), f"Invalid category id: {category_id!r}")
        require(category_id not in category_ids, f"Duplicate category id: {category_id}")
        require(bool(category.get("name")), f"Category is missing name: {category_id}")
        require((DOWNLOADS / category_id).is_dir(), f"Missing category directory: downloads/{category_id}")
        category_ids.add(category_id)

    document_ids: set[str] = set()
    normalized_documents = []
    for document in documents:
        document_id = document.get("id")
        require(isinstance(document_id, str) and re.fullmatch(r"[a-z0-9][a-z0-9-]*", document_id), f"Invalid document id: {document_id!r}")
        require(document_id not in document_ids, f"Duplicate document id: {document_id}")
        require(bool(document.get("title")), f"Document is missing title: {document_id}")
        category_id = document.get("categoryId")
        require(category_id in category_ids, f"Unknown category for document: {document_id} → {category_id}")
        require(bool(document.get("updatedAt")), f"Document is missing updatedAt: {document_id}")

        relative = PurePosixPath(str(document.get("file") or ""))
        require(not relative.is_absolute() and ".." not in relative.parts, f"Unsafe document path: {document_id} → {relative}")
        require(bool(relative.parts) and relative.parts[0] == category_id, f"Document path must stay in its category: {document_id} → {relative}")
        target = (DOWNLOADS / Path(*relative.parts)).resolve()
        require(target.is_relative_to(DOWNLOADS.resolve()) and target.is_file(), f"Missing download file: downloads/{relative.as_posix()}")

        normalized = dict(document)
        normalized["format"] = target.suffix.lstrip(".").upper()
        normalized["sizeBytes"] = target.stat().st_size
        normalized_documents.append(normalized)
        document_ids.add(document_id)

    return {
        "schemaVersion": 1,
        "updatedAt": manifest.get("updatedAt") or "",
        "categories": categories,
        "documents": normalized_documents,
    }


def main() -> None:
    data = build()
    payload = json.dumps(data, ensure_ascii=False, indent=2)
    OUTPUT.write_text(f"window.PORTAL_DOWNLOADS_DATA = {payload};\n", encoding="utf-8", newline="\n")
    print(f"Generated {OUTPUT.relative_to(ROOT)} ({len(data['categories'])} categories, {len(data['documents'])} documents)")


if __name__ == "__main__":
    main()
