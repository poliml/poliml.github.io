---
title: "TF-IDF: why term frequency alone isn't enough"
date: 2026-12-05
description: "What goes wrong when we score documents by raw term counts, and how log-TF, length normalization and IDF fix it, with tiny worked examples."
tags: ["information retrieval", "nlp", "python"]
table-of-contents: true
draft: false
---
TF-IDF scores how important a word is **to one document** within **a whole collection**. It multiplies two numbers: how often the word appears in the document (TF) and how rare it is across the collection (IDF). Each half fixes a different problem, and the easiest way to see why both are needed is to break things on purpose with tiny examples.

<!--more-->

## The toy collection

Every example in this note uses these four documents ($N = 4$):

| doc | text |
|---|---|
| d1 | the cat sat on the mat |
| d2 | the dog sat on the log |
| d3 | the cat chased the dog |
| d4 | the bird sang |

The task: given a query, **rank** the documents from most to least relevant.

## Step 1: score by term frequency (TF)

The simplest idea: a document is about a word if the word appears in it a lot. The **term frequency** $\mathrm{tf}(t, d)$ is the number of times term $t$ occurs in document $d$:

| term | d1 | d2 | d3 | d4 |
|---|---|---|---|---|
| the | 2 | 2 | 2 | 1 |
| cat | 1 | 0 | 1 | 0 |
| dog | 0 | 1 | 1 | 0 |
| mat | 1 | 0 | 0 | 0 |

To score a document for a query, add up the TF of each query term:

$$
\text{score}(q, d) = \sum_{t \in q} \mathrm{tf}(t, d)
$$

**Example.** Query: `the cat`

| doc | tf(the) | tf(cat) | score |
|---|---|---|---|
| d1 | 2 | 1 | **3** |
| d2 | 2 | 0 | **2** |
| d3 | 2 | 1 | **3** |
| d4 | 1 | 0 | **1** |

It looks reasonable at first: d1 and d3 come out on top. But look at **d2**, which has nothing to do with cats and still scores 2, twice as much as d4. All of those points come from the word *the*.

## Problems with raw TF

### Problem 1: common words dominate

In the example above, *the* contributed **2 points** to d1's score and *cat* contributed **1**. The least informative word in the query counted twice as much as the only word that matters.

Push it further. Add a nonsense document `d5 = "the the the the"`. For the query `the cat`, it scores 4 and **beats every real document**, without ever mentioning a cat.

TF only knows how often a word appears **inside one document**. It has no idea whether that word is special or appears everywhere. Removing stopwords helps with *the*, but the same problem shows up with words that aren't stopwords. In a collection of cooking recipes, *add* or *cup* appear in almost every document and say very little.

### Problem 2: relevance doesn't grow linearly with count

Compare two documents for the query `cat`:

- d1: "the cat sat on the mat", so $\mathrm{tf} = 1$
- d6: "cat cat cat cat cat cat cat cat cat cat", so $\mathrm{tf} = 10$

Raw TF says d6 is **ten times** more relevant than d1. The first occurrence of *cat* tells us a lot: the document is about cats. The tenth occurrence tells us almost nothing new. It's also an easy way to game the ranking, by repeating a keyword.

The usual fix is **sublinear (log) TF**:

$$
\mathrm{tf}_{\log}(t, d) =
\begin{cases}
1 + \log_{10} \mathrm{tf}(t, d) & \text{if } \mathrm{tf}(t, d) > 0 \\
0 & \text{otherwise}
\end{cases}
$$

| raw tf | 0 | 1 | 2 | 10 | 100 | 1000 |
|---|---|---|---|---|---|---|
| $1 + \log_{10}$ tf | 0 | 1 | 1.30 | 2 | 3 | 4 |

Now d6 scores 2 instead of 10. Repetition still helps a little, but each new occurrence is worth less than the one before.

### Problem 3: long documents win for free

Query: `cat`

- A: a 5-word post, "my cat is so cute": $\mathrm{tf} = 1$
- B: a 1,000-word economics article that mentions "fat cat" bankers 3 times: $\mathrm{tf} = 3$

Raw TF ranks B above A, but A is clearly the one about cats. Longer documents contain more words, so they collect more matches by chance.

One fix is to divide by the document length:

$$
\mathrm{tf}_{\text{rel}}(t, d) = \frac{\mathrm{tf}(t, d)}{|d|}
\qquad
A: \tfrac{1}{5} = 0.2
\qquad
B: \tfrac{3}{1000} = 0.003
$$

Now A wins easily. In practice, search engines usually normalize the whole document vector to length 1 (**cosine normalization**). BM25 goes further and normalizes against the average document length.

Log-TF and length normalization fix problems 2 and 3. **Problem 1 is different:** no matter how we transform the count inside a single document, we can't tell that *the* is common everywhere. For that we need to look at the **whole collection**.

## Step 2: inverse document frequency (IDF)

The **document frequency** $\mathrm{df}_t$ is the number of documents that contain $t$ at least once. A word that appears in every document can't help us tell documents apart. A word that appears in only one is a strong signal.

$$
\mathrm{idf}(t) = \log_{10} \frac{N}{\mathrm{df}_t}
$$

For our collection, $N = 4$:

| term | df | N / df | idf |
|---|---|---|---|
| the | 4 | 1 | **0** |
| cat | 2 | 2 | 0.301 |
| dog | 2 | 2 | 0.301 |
| sat | 2 | 2 | 0.301 |
| mat | 1 | 4 | **0.602** |

Some things to notice:

- *the* appears in **every** document, so its IDF is $\log 1 = 0$. It is ignored completely.
- *mat* appears in only one document, so it gets the highest weight.
- IDF is a property of the **term**, the same for every document. TF is a property of the **(term, document)** pair.

### Why the log in IDF?

Without the log, IDF would be just $N / \mathrm{df}$. Take a realistic collection with $N = 1{,}000{,}000$:

| df | N / df | $\log_{10}(N/\mathrm{df})$ |
|---|---|---|
| 1 | 1,000,000 | 6 |
| 10 | 100,000 | 5 |
| 1,000 | 1,000 | 3 |
| 1,000,000 | 1 | 0 |

Without the log, a term that appears in 1 document would weigh **1,000 times** more than one that appears in 1,000 documents. A single typo in the query would decide the ranking on its own. With the log, the rare term weighs **2 times** more ($6$ vs $3$). Rarer still means more important, but within reason.

The base of the log doesn't matter for ranking. Changing it multiplies every IDF by the same constant, so the order of the results stays the same.

## Step 3: putting it together

The TF-IDF weight of a term in a document is the product of the two parts:

$$
w(t, d) = \mathrm{tf}(t, d) \times \mathrm{idf}(t)
$$

and a query score is the sum over the query terms:

$$
\text{score}(q, d) = \sum_{t \in q} w(t, d)
$$

**Example 1.** Query `the cat`, using raw TF times IDF:

| doc | the: tf × 0 | cat: tf × 0.301 | score | TF-only score |
|---|---|---|---|---|
| d1 | 0 | 1 × 0.301 | **0.301** | 3 |
| d2 | 0 | 0 | **0** | 2 |
| d3 | 0 | 1 × 0.301 | **0.301** | 3 |
| d4 | 0 | 0 | **0** | 1 |

d2 dropped from 2 to **0**. The nonsense document `the the the the` would also score **0**. The query is now effectively just `cat`, which is what the user cared about.

**Example 2.** Query `cat mat`:

| doc | cat (0.301) | mat (0.602) | score |
|---|---|---|---|
| d1 | 0.301 | 0.602 | **0.903** |
| d3 | 0.301 | 0 | **0.301** |
| d2, d4 | 0 | 0 | **0** |

Both d1 and d3 mention *cat*, but only d1 has the rare word *mat*, so it ranks three times higher.

### Try it yourself

Edit the documents or the query and switch the weighting. Things to try: query `the cat` with raw TF, then TF × IDF; press **Add "the the the the"**; press **Add "cat" × 10** and compare raw TF with log TF; try a one-word query like `cat` and see that IDF doesn't change the order.

{{< widget tfidf >}}

**Example 3: when IDF changes nothing.** Query `cat` (one term). d1 and d3 both get $1 \times 0.301$. Multiplying every document's score by the same IDF doesn't change their order. **IDF only matters when a query has two or more terms**, because its job is to decide which query term counts more.

## Common variants

Real systems combine the pieces above in different ways. These are the most common choices:

| part | simple | common in practice |
|---|---|---|
| TF | raw count | $1 + \log \mathrm{tf}$ (sublinear) |
| IDF | $\log \frac{N}{\mathrm{df}}$ | smoothed, e.g. $\ln \frac{1 + N}{1 + \mathrm{df}} + 1$ |
| length | none | cosine normalization of the document vector |

## In practice with scikit-learn

```python
from sklearn.feature_extraction.text import TfidfVectorizer

docs = [
    "the cat sat on the mat",
    "the dog sat on the log",
    "the cat chased the dog",
    "the bird sang",
]

vectorizer = TfidfVectorizer()
X = vectorizer.fit_transform(docs)   # one row per document, rows have length 1

for term, idx in sorted(vectorizer.vocabulary_.items()):
    print(f"{term:8s} idf={vectorizer.idf_[idx]:.3f}")

query = vectorizer.transform(["the cat"])
print((X @ query.T).toarray().ravel().round(3))
```

Output:

```text
bird     idf=1.916
cat      idf=1.511
chased   idf=1.916
dog      idf=1.511
log      idf=1.916
mat      idf=1.916
on       idf=1.511
sang     idf=1.916
sat      idf=1.511
the      idf=1.000
[0.62  0.29  0.676 0.191]
```

The numbers differ from the hand calculations, for two reasons:

- **Smoothed IDF.** scikit-learn uses $\ln \frac{1 + N}{1 + \mathrm{df}} + 1$. The $+1$ at the end means *the* gets IDF 1, not 0, so d2 still scores 0.29 instead of 0. It's still the lowest weight in the vocabulary, though: *cat* gets 1.511.
- **Cosine normalization.** Every document vector has length 1, so the short d3 (5 words) scores a bit higher than d1 (6 words) even though both contain *cat* once.

## What TF-IDF still can't do

- **Synonyms:** `car` doesn't match "automobile". Each word is its own dimension.
- **Word order:** "dog bites man" and "man bites dog" get the same vector.
- **TF saturation:** log-TF slows down the growth but never stops it. BM25 adds a proper cap, which I'll cover in a separate note.

## Check yourself

Use the toy collection above.

1. Score the query `dog log` with TF-IDF (raw TF times $\log_{10}$ IDF). Which document wins?
2. Add `d5 = "the the the the"`. Without recomputing anything, what's its TF-IDF score for `the cat`?
3. Why doesn't IDF change the ranking for the query `sat`?

<details>
<summary>Answers</summary>

1. *dog* has df 2, so IDF 0.301. *log* has df 1, so IDF 0.602. d2 scores $0.301 + 0.602 = 0.903$, d3 scores $0.301$, and d1 and d4 score $0$. **d2 wins.**
2. **0**, because the only matching term is *the*. (Adding d5 does change *the*'s df to 5 and $N$ to 5, so its IDF is still $\log 1 = 0$.)
3. It's a single-term query, so every document's score is multiplied by the same IDF, and the order stays the same.

</details>

## Further reading

- Manning, Raghavan & Schütze, *Introduction to Information Retrieval*, chapter 6 ("Scoring, term weighting and the vector space model"). [Free online](https://nlp.stanford.edu/IR-book/).
- [scikit-learn docs on TF-IDF](https://scikit-learn.org/stable/modules/feature_extraction.html#tfidf-term-weighting).
