---
title: "Boolean retrieval: inverted indexes, their limits, and the extended model"
date: 2026-12-05
description: "How a standard inverted index answers AND/OR/NOT queries, why strict Boolean retrieval falls short, and how the Extended Boolean (p-norm) model fixes it."
tags: ["information retrieval", "boolean retrieval", "inverted index", "python"]
table-of-contents: true
draft: false
---
Boolean retrieval is the first search model you meet in any IR course: a query is a logical expression like `index AND retrieval`, and a document either matches it or it doesn't. Here I go through how a **standard inverted index** makes this fast, where the model **breaks down**, and why the **Extended Boolean model** was proposed to fix it.

[![Open In Colab](https://colab.research.google.com/assets/colab-badge.svg)](https://colab.research.google.com/github/poliml/poliml.github.io/blob/main/notebooks/boolean_retrieval.ipynb) Everything here is also implemented in plain Python in the companion notebook.

<!--more-->

## A tiny collection

To keep things visual, I'll use six one-line documents:

| doc | text |
|---|---|
| d1 | Boolean retrieval answers queries with set operations |
| d2 | An inverted index maps each term to a postings list |
| d3 | Search engines build an inverted index for fast retrieval |
| d4 | Ranking orders documents by estimated relevance |
| d5 | Boolean queries cannot rank the retrieved documents |
| d6 | Index compression saves memory in retrieval systems |

Each document is lowercased, split into words, and stopwords like *an*, *the* and *with* are removed. There's no stemming, which will matter later.

## From incidence matrix to inverted index

The most direct way to answer Boolean queries is a **term-document incidence matrix**: one row per term, one column per document, with a `1` where the term occurs.

![Term-document incidence matrix for six terms and six documents. The row for "index" has 1s in d2, d3 and d6.](incidence-matrix.svg)

To answer `index AND retrieval`, take the two rows (`011001` and `101001`), apply a bitwise AND, and you get `001001`: documents **d3 and d6**.

The problem is size. Even in this toy example, 79% of the cells are zero. Manning, Raghavan and Schütze give a realistic example: 1 million documents and 500,000 distinct terms make a matrix with half a trillion cells, and at least 99.8% of them are zeros.

The fix is to **store only the 1s**. That gives us the **standard inverted index**:

![Inverted index: a dictionary of terms, each with its document frequency, pointing to a sorted list of document IDs.](inverted-index.svg)

- The **dictionary** holds every term, usually with its **document frequency** (df), the number of documents that contain it.
- Each term points to a **postings list**: the IDs of the documents that contain it, **sorted** in increasing order.

Sorting the postings is the key design decision. It makes queries cheap, as the next section shows.

Here is the index for our six documents. Type a query and see which postings it reads and which documents come back. Try `boolean AND index AND retrieval` too: you'll meet it again in the limitations section.

{{< widget boolean >}}

## Answering a query by merging postings

To compute `index AND retrieval`, walk both postings lists at the same time, one pointer per list:

![Step-by-step intersection of the postings for "index" (2, 3, 6) and "retrieval" (1, 3, 6), giving the result {3, 6}.](intersection.svg)

At each step, compare the two current doc IDs. If they are equal, the document is in both lists: add it to the result and advance both pointers. If they differ, advance the pointer with the **smaller** ID, since that document cannot appear in the other list.

Try it with any two terms. Pick a pair where one list is much shorter than the other, and count the comparisons:

{{< widget merge >}}

Each pointer only moves forward, so intersecting lists of length $x$ and $y$ takes $O(x + y)$ steps. `OR` (union) and `AND NOT` (difference) are variations of the same merge.

For longer queries like `t1 AND t2 AND t3`, the standard trick is to **process terms in order of increasing df**. The intermediate result can only shrink, so starting with the rarest term keeps it small. Sometimes it becomes empty early and you can stop.

This is all very efficient, and for decades, commercial legal and medical search systems worked exactly like this. So what's the problem?

## Where strict Boolean retrieval falls short

Take a reasonable query: `boolean AND index AND retrieval`. For each document, count how many of the three terms it contains:

![Bar chart of query terms matched per document. d1, d3 and d6 match 2 of 3 terms, d2 and d5 match 1, d4 matches none. AND requires 3 of 3 and returns nothing. OR requires 1 of 3 and returns 5 tied documents.](feast-or-famine.svg)

That chart shows most of the model's weaknesses:

1. **Feast or famine.** `AND` returns **zero** documents. Switch to `OR` and you get **five of six**. Real users bounce between empty result sets and huge ones while adding and removing terms.
2. **No ranking.** The result is a *set*. With `OR`, d5 (1 matching term) and d6 (2 matching terms) are equals. With millions of documents, an unordered list of 50,000 matches is useless.
3. **Partial matches don't count.** d1, d3 and d6 match 2 of the 3 terms and are clearly relevant. Strict `AND` throws them away exactly like d4, which matches nothing.
4. **All terms are equal.** A posting only says that a term *occurs* in a document. A document that mentions *index* ten times and one that mentions it once in passing look the same, because the index stores no weights.
5. **Exact matching.** d5 talks about *retrieved* documents, but our index has no stemming, so it doesn't match *retrieval*. (Stemming helps, but it doesn't fix the other four problems.)
6. **Queries are hard to write.** Expert searchers such as librarians and lawyers can write precise Boolean expressions. Most people can't, and shouldn't have to.

Problems 1 to 4 have the same root: the model is **binary in both the documents and the operators**. A term is either present or absent, and `AND` is either fully satisfied or not at all.

## The Extended Boolean model

The **Extended Boolean model** (Salton, Fox and Wu, 1983) asks a simple question: can we keep the familiar `AND`/`OR` operators but get a **ranked** result, with partial matches counted?

It extends two things: the index and the operators.

### Extending the index: weighted postings

Instead of storing only the doc ID, each posting stores a **(doc ID, weight)** pair. The weight $w \in [0, 1]$ measures how strongly the document is about the term, usually from a normalized tf-idf.

![Weighted postings for "index" and "retrieval", and the ranked result of index AND retrieval with p = 2: d6 0.49, d3 0.45, d2 0.29, d1 0.24.](weighted-postings.svg)

The weights in this figure are made up for illustration. Notice what changes in the result: d3 and d6 (dark) are the same documents strict `AND` would return, but now they are **ordered**. d2 and d1, which contain only one of the terms, are **still in the list** with lower scores, instead of disappearing.

### Extending the operators: the p-norm

Picture each document as a point in a space with one axis per query term. For two terms, that's the unit square, with coordinates $(w_1, w_2)$.

- For `OR`, the worst place to be is the corner $(0, 0)$, where neither term occurs. Score a document by **how far it is from $(0, 0)$**.
- For `AND`, the ideal place is the corner $(1, 1)$, where both terms are strongly present. Score a document by **how close it is to $(1, 1)$**.

Distances are measured with a **p-norm**, normalized so that scores stay in $[0, 1]$. For a query with $m$ terms:

$$
\text{sim}(d, q_{OR}) = \left(\frac{w_1^p + w_2^p + \dots + w_m^p}{m}\right)^{1/p}
$$

$$
\text{sim}(d, q_{AND}) = 1 - \left(\frac{(1-w_1)^p + (1-w_2)^p + \dots + (1-w_m)^p}{m}\right)^{1/p}
$$

The parameter $p$ controls how strict the operators are:

- $p = 1$: `AND` and `OR` both become the **average** of the weights. The operators lose their meaning and the model behaves like a vector-space model.
- $p \to \infty$: `OR` becomes $\max(w_i)$ and `AND` becomes $\min(w_i)$. That's fuzzy-set logic, and with 0/1 weights it's exactly the **classic Boolean model**.
- Values in between give a **smooth compromise**.

Here are the iso-score curves for four example documents, A $(1, 1)$, B $(0.8, 0)$, C $(0.5, 0.5)$ and D $(0.2, 0.9)$:

![Six heatmaps of p-norm scores over the unit square, for OR and AND with p = 1, 2 and infinity, with documents A, B, C and D plotted on each.](p-norm.svg)

Move your own document around and slide $p$ to see the curves change shape:

{{< widget pnorm >}}

| doc $(w_{index}, w_{retrieval})$ | OR, $p=1$ | OR, $p=2$ | OR, $p=\infty$ | AND, $p=1$ | AND, $p=2$ | AND, $p=\infty$ |
|---|---|---|---|---|---|---|
| A (1.0, 1.0) | 1.00 | 1.00 | 1.00 | 1.00 | 1.00 | 1.00 |
| B (0.8, 0.0) | 0.40 | 0.57 | 0.80 | 0.40 | 0.28 | 0.00 |
| C (0.5, 0.5) | 0.50 | 0.50 | 0.50 | 0.50 | 0.50 | 0.50 |
| D (0.2, 0.9) | 0.55 | 0.65 | 0.90 | 0.55 | 0.43 | 0.20 |

Look at document **B**, which has only one of the two terms:

- For `AND` with $p = \infty$, it scores **0**, just like strict Boolean: one missing term kills it.
- With $p = 2$, it gets **0.28**. It's ranked below the balanced C (0.50), but it isn't discarded.
- For `OR`, increasing $p$ *rewards* B for having one strong term, because the curves bend around the origin.

So the p-norm keeps Boolean *intent*: `AND` still prefers documents that have **all** the terms, and `OR` is happy with **any**. It just turns the hard yes/no into a graded score. Operators can also be nested, for example `(index OR postings) AND retrieval`, by applying the formulas recursively. That's something the plain vector model can't express.

### The cost

Nothing is free:

- The index must store **weights**, so postings get bigger.
- Every candidate document must be **scored**, instead of just set-merged.
- You need to pick $p$ (or several, since it can vary per operator) and a weighting scheme.

In practice, modern engines settled on ranked models like BM25 for free-text queries and kept Boolean filters for structured constraints. Still, the Extended Boolean model is a great bridge between the two worlds, and it shows that "Boolean vs. ranked" is a dial, not a switch.

## Takeaways

- A **standard inverted index** (dictionary + sorted postings) answers Boolean queries in linear time with simple merges.
- **Strict Boolean retrieval** is precise and predictable, but it can't rank, can't count partial matches, and swings between too few and too many results.
- The **Extended Boolean model** keeps `AND`/`OR`/`NOT`, stores **weights** in the postings, and scores documents with a **p-norm**. $p$ moves it from vector-like ($p = 1$) to strictly Boolean ($p = \infty$).

Open the [notebook in Colab](https://colab.research.google.com/github/poliml/poliml.github.io/blob/main/notebooks/boolean_retrieval.ipynb) to build the index, run the merges, and play with $p$ yourself.

## References

- C. D. Manning, P. Raghavan, H. Schütze. *Introduction to Information Retrieval*, chapter 1 ("Boolean retrieval"). Cambridge University Press, 2008. [Free online](https://nlp.stanford.edu/IR-book/).
- G. Salton, E. A. Fox, H. Wu. "Extended Boolean Information Retrieval". *Communications of the ACM* 26(11), 1983.
- R. Baeza-Yates, B. Ribeiro-Neto. *Modern Information Retrieval*, chapter on classic and alternative IR models. Addison-Wesley.
