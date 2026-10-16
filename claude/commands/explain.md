---
description: Explain a topic, question, or piece of code as one local HTML page with diagrams
argument-hint: <topic, question, or code path>
disable-model-invocation: true
---

Explain $ARGUMENTS as one self-contained HTML page. No argument? Ask what to explain.

The page stays local: write it to `~/.claude/explain/<topic-slug>.html` and `open` it. The Artifact tool stays unused, but the artifact-design skill's page contract applies.

Draw every mechanism the explanation rests on (flow, sequence, structure, state) as a diagram, with artifact-diagramming loaded; tables for comparisons; real code excerpts when the topic is code.

Reply with the file path and a one-line takeaway.
