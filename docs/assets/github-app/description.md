**Keeps a Bikeshed folder and a folder in your repository in step.** Your team reviews and comments in [Bikeshed](https://bikeshed.now), and the people who work in git keep working in git. A version published in Bikeshed becomes a commit on the branch, and a push to the branch becomes the document's next version. Comments, suggestions and sharing stay in Bikeshed.

### What happens after you install it

GitHub sends you to Bikeshed, which says the App is installed and that nothing syncs yet. Sign in, choose a repository and a folder for it in Bikeshed, and connect them. Nothing syncs until you press Connect. If you installed it for your team, you're done: anyone who can push to those repositories connects them from their own Bikeshed account.

### You're not an owner?

GitHub sends your request to your organisation's owners, and nothing is installed until one of them approves it. Meanwhile you can install it on your own account and try it with a repository of yours.

### What it asks for, and why

- **Contents: read and write**, to commit what a connected folder holds, to read what was pushed, and to keep a `bikeshed/` branch for a document changed on both sides.
- **Pull requests: read and write**, to open a pull request when a document changed on both sides, and to close its own when that document goes to the Trash or stops syncing.
- **Commit statuses: read and write**, to report `bikeshed/sync` on a push it took, in counts only.
- **Metadata: read**, which GitHub requires of every App.

It never asks for **Workflows**, so nothing it syncs can change your CI, or for **Administration**, so it can't change a repository's settings.

### How it behaves

- **Installing it connects nothing.** A folder's owner connects the folder from Bikeshed, and only to a repository they can push to.
- **It merges nothing.** When both sides changed a document, it opens a pull request carrying Bikeshed's copy, a saved draft included. Merge it and the merged file becomes the next version in Bikeshed; close it and GitHub's copy does.
- **It doesn't write over a change made on GitHub.** Removing many documents, at once or a few at a time over a day, pauses the folder and asks first.
- **Its commits are its own,** signed and marked Verified by GitHub. Each names the people behind it by the name they use in Bikeshed, never by an email address.
- **It keeps no GitHub token of yours.** Connecting asks you to sign in to GitHub once, so Bikeshed can see who you are and which repositories you can push to.
- **A `.bikeshedignore`** at the repository's root, read the way git reads `.gitignore`, names what sync leaves alone.

Bikeshed's [privacy policy](https://bikeshed.now/privacy) says what sync stores and who can see it.
