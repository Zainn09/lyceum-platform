# Research notes: how researchers discuss work today

Done before building Lyceum (Dec 29, 2026). The question: where do graduate-level researchers, like the Stanford and Harvard workshop culture, discuss theses, papers and ideas, and what's missing?

## What exists

### alphaXiv (online, paper comments)
- Lets readers comment on specific sections of arXiv papers. Began as a Stanford class project; public since December 2023.
- First year: about 5,000 comments, mostly CS and physics; more than half were technical clarification or research-extension questions. About 12,000 accounts.
- Named comments discouraged heated disputes compared with anonymous sites.
- Restricting to verified academics cut participation too much, so they opened sign-up to everyone.
- Automated filtering plus community votes; comments below −3 are hidden but viewable. Only 11 deletions in a year.
- Some authors revised papers in response to comments.
- Source: https://alphaxiv.org/blog/one-year

### PubPeer (online, post-publication review)
- Anonymous comments on published papers, known for spotting image and data problems.
- Anonymity protects junior critics but makes threads more adversarial (alphaXiv's own comparison).

### ResearchGate and Academia.edu (academic social networks)
- Nature survey: just under half of respondents visit ResearchGate regularly (second to Google Scholar); 5% visit Academia.edu regularly.
- Top use is keeping a profile; only 15% commented on research on ResearchGate versus 40% on Twitter.
- Complaints: automated invitation emails ("a disgraceful kind of marketing"), auto-generated profiles, spam, copyright takedowns.
- Source: https://www.nature.com/news/onlinecollaboration-scientistsand-the-social-network-1.15711

### OpenReview (online, formal review)
- Open, structured peer review for conference submissions. Excellent rigour, but tied to deadlines and finished submissions.

### University research workshops (offline)
- Stanford Humanities Center research workshops: faculty, graduate students, fellows and visitors; graduate students act as co-chairs, presenters and discussants, "the heart of the Research Workshop experience".
- Works in progress presented there often become dissertations, books and articles. Some groups run for more than ten years; they cross fields and periods.
- Closed to the hosting campus.
- Source: https://shc.stanford.edu/stanford-humanities-center/workshops/research-workshops
- Stanford also runs many graduate-student-led interdisciplinary groups (VPGE student projects, graduate roundtables, discussion seminars).

## The gap

There are places to publish (arXiv), to review (OpenReview, PubPeer) and to be seen (ResearchGate). There is no open place that does what a good graduate workshop does: read unfinished work closely, push on it, and help it improve, across fields, with live conversation.

## Design decisions that follow

| Finding | Lyceum decision |
| --- | --- |
| Named comments stay civil (alphaXiv) | Contributors post under a name and handle; reading needs no account |
| Verified-only gate killed participation (alphaXiv) | Open sign-up; university email gives an optional badge only |
| Vote-folding at −3 works (alphaXiv) | Same threshold; folded posts stay viewable |
| Anonymous critique gets heated (PubPeer) | Objection is a first-class tag, with norms to argue with claims, not people |
| Metrics and spam drive people away (ResearchGate) | No follower counts or download metrics, no automated invites; reputation comes from responding to others |
| Formal review is deadline-bound (OpenReview) | Structured tags without deadlines; works at any stage from Idea to Preprint |
| Workshops = pre-circulated drafts + discussants (Stanford) | Workshop section: abstract, stage, "what feedback I want", tagged threaded responses |
| Workshops are recurring groups | Rooms: open rooms, scheduled seminars and reading groups with live presence |
