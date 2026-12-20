"""Small document retrieval. All candidates belong to one authorised PDF."""

from collections import Counter
import math
import re
import unicodedata

STOP = set(
    """the a an how when what which is in are of to for do does on and where who i can
ما هو هي في من على متى هل عن كيف الى و كم
le la les des de est quel quelle quels quelles et du un une à pour dans
co jak jest z i w na kiedy""".split()
)


def tokens(text):
    text = unicodedata.normalize("NFKC", text).casefold()
    text = re.sub(r"[\u0640\u064B-\u065F\u0670]", "", text)
    text = re.sub("[إأآ]", "ا", text)
    terms = re.findall(r"[^\W_]+", text)
    return [
        t[2:] if t.startswith("ال") and len(t) > 4 else t
        for t in terms
        if t not in STOP
    ]


def bm25(query, texts):
    terms = set(tokens(query))
    counts = [Counter(tokens(s)) for s in texts]
    sizes = [sum(c.values()) for c in counts]
    avg = sum(sizes) / len(sizes) or 1
    df = Counter(term for c in counts for term in terms.intersection(c))
    weights = {
        t: math.log(1 + (len(counts) - n + 0.5) / (n + 0.5)) for t, n in df.items()
    }
    for c, size in zip(counts, sizes):
        saturation = 1.2 * (0.25 + 0.75 * size / avg)
        yield sum(
            weights[t] * c[t] * 2.2 / (c[t] + saturation) for t in weights if t in c
        )


def retrieve(query, chunks, similarities=None):
    lexical = list(bm25(query, [c["text"] for c in chunks]))
    peak = max(lexical) or 1
    scores = [value / peak for value in lexical]
    if similarities is not None:
        scores = [
            0.4 * value + 0.6 * max(0, similarities[i])
            for i, value in enumerate(scores)
        ]
    ranked = sorted(range(len(scores)), key=scores.__getitem__, reverse=True)
    results = []
    for i in ranked:
        chunk = chunks[i]
        if scores[i] <= 0 or any(s["text"] == chunk["text"] for s in results):
            continue
        results.append({"page": chunk["page"], "text": chunk["text"]})
        if len(results) == 3:
            break
    return results


def excerpt(query, text):
    # Return complete sentences when the passage contains sentence boundaries.
    sentences = re.split(r"(?<=[.!?؟])\s+|\n+", text)
    scores = list(bm25(query, sentences))
    return (
        sentences[max(range(len(scores)), key=scores.__getitem__)]
        if max(scores) > 0
        else text
    )
