---
title: Hand-authored release notes
tags: [sync, markdown]
---

Release notes
=============

This file was written by hand in an editor that wraps at
seventy-two columns, so every paragraph spans several lines,
and it links to the [project page][ref] the way people do.

The second paragraph wraps as well, and it carries the word
the tests change: WORDA sits alone on this middle line, so
an edit to it should rewrite this paragraph and nothing else.

* A star bullet
* Another star bullet
* A third, which the list test edits: LISTWORD

| Name  | Kind   | Size |
|:------|:------:|-----:|
| alpha | letter |    1 |
| beta  | letter |   22 |


> [!NOTE]
> An alert that GitHub draws as a callout, wrapped
> over two lines in the source.

A short paragraph that the delete test removes: DELETEME,
wrapped over two lines.

<!-- An author's comment, kept as written. -->

```md
# not a title
```

A claim that needs a source[^1], and its note
at the end of the file.

[^1]: The source, as a footnote definition.

[ref]: https://example.org/project
