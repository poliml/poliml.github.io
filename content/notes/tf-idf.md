---
title: "TF-IDF: measuring how important a word is"
date: 2026-12-05
description: "Study note on TF-IDF, with the formula and a Python example."
tags: ["information retrieval", "nlp", "python"]
table-of-contents: true
draft: false
---
> **Example:** this note is here to show how formulas and code look on the site. Feel free to delete it or rewrite it your way.

TF-IDF is a way to **weight** the words in a document: words that are frequent in *that* document but rare across the collection get a high weight.

<!--more-->

## Term frequency (TF)

A common definition is the relative frequency of term $t$ in document $d$:

$$
\mathrm{tf}(t, d) = \frac{f_{t,d}}{\sum_{t' \in d} f_{t',d}}
$$

where $f_{t,d}$ is how many times $t$ appears in $d$.

## Inverse document frequency (IDF)

With $N$ documents in the collection and $\mathrm{df}_t$ documents containing $t$:

$$
\mathrm{idf}(t) = \log \frac{N}{\mathrm{df}_t}
$$

The final weight is the product: $\mathrm{tfidf}(t, d) = \mathrm{tf}(t, d) \cdot \mathrm{idf}(t)$.

## In practice, with scikit-learn

```python
from sklearn.feature_extraction.text import TfidfVectorizer

docs = [
    "the cat climbed onto the roof",
    "the dog barked at the cat",
    "text search with tf-idf",
]

vectorizer = TfidfVectorizer()
X = vectorizer.fit_transform(docs)

for term, idx in sorted(vectorizer.vocabulary_.items()):
    print(f"{term:10s} idf={vectorizer.idf_[idx]:.3f}")
```

One detail: by default scikit-learn uses a **smoothed** IDF, $\ln\frac{1 + N}{1 + \mathrm{df}_t} + 1$, and normalizes each document vector. That's why the numbers won't match the formula above exactly.

## To review

- [ ] Why the $\log$ in IDF?
- [ ] Compare TF-IDF with BM25
