"""Embedded Qdrant cache. SQL is the durable source of truth."""

from threading import RLock
from collections import OrderedDict
from qdrant_client import QdrantClient, models

_client = QdrantClient(":memory:")
_lock = RLock()
_recent = OrderedDict()


def forget(doc_id):
    with _lock:
        if doc_id in _recent:
            _client.delete_collection(doc_id)
            del _recent[doc_id]


def similarities(doc_id, chunks, query):
    with _lock:
        if doc_id not in _recent:
            if len(_recent) >= 8:
                forget(next(iter(_recent)))
            _client.create_collection(
                doc_id,
                vectors_config=models.VectorParams(
                    size=len(query), distance=models.Distance.COSINE
                ),
            )
            try:
                points = [
                    models.PointStruct(id=i, vector=list(map(float, c["vector"])))
                    for i, c in enumerate(chunks)
                ]
                _client.upsert(doc_id, points=points)
            except Exception:
                _client.delete_collection(doc_id)
                raise
            _recent[doc_id] = None
        _recent.move_to_end(doc_id)
        hits = _client.query_points(
            doc_id, query=list(map(float, query)), limit=len(chunks), with_payload=False
        ).points
        return {p.id: p.score for p in hits}
