# Data

| File | What it is | Source and license |
|---|---|---|
| `heldout.txt` | 22,927 English sentences held out of the letter model's training (every 100th Tatoeba sentence, original case). All capacity numbers are measured on these. | Tatoeba, tatoeba.org, CC BY 2.0 FR. Attribution: the Tatoeba contributors. |
| `chat.txt` | 50 short everyday messages written by hand for this project ("i love you", "see you at 9pm!"). Kept out of training and used while tuning, so it is a tuning set, not a clean test set. | This project. |
| `gutenberg-ids.txt` | The 49 Project Gutenberg books used for training: id, title, author. Download each as `https://www.gutenberg.org/cache/epub/<id>/pg<id>.txt`. | Public domain in the US. |

The word list is not included. It is `google-10000-english-no-swears.txt` (9,894 words, most common first) from github.com/first20hours/google-10000-english.

Tatoeba sentences: `https://downloads.tatoeba.org/exports/per_language/eng/eng_sentences.tsv.bz2` (unpack it; 2,016,142 sentences when this was built).
