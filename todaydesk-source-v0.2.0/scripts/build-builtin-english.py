#!/usr/bin/env python3
"""Regenerate src/lib/builtin-english.ts from Good-Quotes-Authors (MIT).

Usage: python scripts/build-builtin-english.py
Requires: pyarrow
After regenerating, run scripts/translate-builtin-english.py to fill translations
(existing translations are kept when the quote text is unchanged).

Quality filter (applied to the same 5000-quote sample as before, seed 20261218):
  1. author must be in the curated allowlist below (sages, philosophers, writers,
     scientists, a few statesmen with aphoristic works);
  2. reject first-person narration, interview/dialogue cues, pop-culture / politics /
     religion / money topics, profanity, death or violence wording, exclamation marks,
     ellipsis endings, length outside 40-120 characters;
  3. dedupe by normalised text, sort by author/text, keep at most 6 quotes per author.
"""

import json
import random
import re
import tempfile
import unicodedata
from pathlib import Path
from urllib.request import urlretrieve

import pyarrow.parquet as pq

BASE = "https://huggingface.co/datasets/c2p-cmd/Good-Quotes-Authors/resolve/main/"
SOURCES = (
    ("train", BASE + "train/train-00000-of-00001.parquet", "text"),
    ("test", BASE + "test/train-00000-of-00001.parquet", "content"),
)
CACHE = Path(tempfile.gettempdir()) / "todaydesk-good-quotes-authors"
OUT = Path(__file__).resolve().parent.parent / "src" / "lib" / "builtin-english.ts"
SEED = 20261218
COUNT = 5000
MAX_PER_AUTHOR = 6

# 先哲、文学家、科学家与格言体名著作者
QUALITY_AUTHORS = {
    "The Buddha", "Buddha", "Dalai Lama", "Thích Nhất Hạnh",
    "Confucius", "Laozi", "Lao Tzu", "Mencius",
    "Sun Tzu", "Aristotle", "Plato", "Socrates",
    "Epicurus", "Epictetus", "Seneca the Younger", "Lucius Annaeus Seneca",
    "Marcus Aurelius", "Marcus Tullius Cicero", "Cicero", "Plutarch",
    "Heraclitus", "Sophocles", "Euripides", "Aeschylus",
    "Ovid", "Horace", "Virgil", "Publilius Syrus",
    "Plautus", "Saint Augustine", "Augustine of Hippo", "Thomas Aquinas",
    "Thomas a Kempis", "Francis of Assisi", "Rumi", "Chanakya",
    "Kahlil Gibran", "Khalil Gibran", "Rabindranath Tagore", "Swami Vivekananda",
    "Ramakrishna", "Naguib Mahfouz", "Muhammad Iqbal", "René Descartes",
    "Rene Descartes", "Baruch Spinoza", "Blaise Pascal", "David Hume",
    "John Locke", "Thomas Hobbes", "Jean-Jacques Rousseau", "Voltaire",
    "Denis Diderot", "Adam Smith", "Georg Wilhelm Friedrich Hegel", "Arthur Schopenhauer",
    "Søren Kierkegaard", "Soren Kierkegaard", "Friedrich Nietzsche", "Karl Marx",
    "Henri Bergson", "Alfred North Whitehead", "Bertrand Russell", "Karl Kraus",
    "Theodor Adorno", "William James", "John Dewey", "Carl Jung",
    "Sigmund Freud", "Alfred Adler", "Abraham Maslow", "Rollo May",
    "Gaston Bachelard", "Simone Weil", "Michel de Montaigne", "Francois de La Rochefoucauld",
    "François de La Rochefoucauld", "Jean de la Bruyere", "Nicolas Chamfort", "Baltasar Gracian",
    "Desiderius Erasmus", "Niccolo Machiavelli", "Niccolò Machiavelli", "Francis Bacon",
    "Jonathan Swift", "Samuel Johnson", "Joseph Addison", "Edmund Burke",
    "Thomas Paine", "Thomas Carlyle", "John Ruskin", "William Hazlitt",
    "Charles Lamb", "William Blake", "William Wordsworth", "Samuel Taylor Coleridge",
    "Lord Byron", "Percy Bysshe Shelley", "John Keats", "Alfred Lord Tennyson",
    "Robert Browning", "Elizabeth Barrett Browning", "Elizabeth Browning", "Robert Frost",
    "Walt Whitman", "Henry Wadsworth Longfellow", "Edgar Allan Poe", "Ralph Waldo Emerson",
    "Henry David Thoreau", "Henry Adams", "Oliver Wendell Holmes", "Oliver Wendell Holmes Jr.",
    "Henry Ward Beecher", "William Ellery Channing", "John Burroughs", "John Muir",
    "Thomas Browne", "Joseph Butler", "Jeremy Taylor", "Thomas Fuller",
    "George Herbert", "Hannah More", "Washington Irving", "Nathaniel Hawthorne",
    "Herman Melville", "Henry James", "Mark Twain", "Ambrose Bierce",
    "H. L. Mencken", "James Thurber", "Robert Benchley", "Josh Billings",
    "Kin Hubbard", "Will Rogers", "George Santayana", "Will Durant",
    "Lewis Mumford", "Jacob Bronowski", "E. O. Wilson", "Joseph Wood Krutch",
    "George Eliot", "George Sand", "Jane Austen", "Charles Dickens",
    "William Makepeace Thackeray", "Robert Louis Stevenson", "Oscar Wilde", "George Bernard Shaw",
    "Bernard Shaw", "H. G. Wells", "Aldous Huxley", "George Orwell",
    "Ernest Hemingway", "Virginia Woolf", "James Joyce", "Franz Kafka",
    "Marcel Proust", "Thomas Hardy", "David Herbert Lawrence", "E. M. Forster",
    "W. Somerset Maugham", "Graham Greene", "Kurt Vonnegut", "Ray Bradbury",
    "Arthur C. Clarke", "Isaac Asimov", "Umberto Eco", "Milan Kundera",
    "Albert Camus", "Jean-Paul Sartre", "Andre Gide", "André Gide",
    "Paul Valery", "Anatole France", "Stendhal", "Honore de Balzac",
    "Gustave Flaubert", "Emile Zola", "Victor Hugo", "Anton Chekhov",
    "Leo Tolstoy", "Nikos Kazantzakis", "Doris Lessing", "Iris Murdoch",
    "John Updike", "Maya Angelou", "Alice Walker", "James A. Baldwin",
    "James Baldwin", "Frederick Douglass", "Elie Wiesel", "Anne Frank",
    "Helen Keller", "Pearl S. Buck", "Willa Cather", "Edith Wharton",
    "Gertrude Stein", "Anaïs Nin", "Anais Nin", "Ursula K. Le Guin",
    "Fran Lebowitz", "Maya Lin", "Rita Mae Brown", "Johann Wolfgang von Goethe",
    "Friedrich Schiller", "Heinrich Heine", "Hermann Hesse", "Bertolt Brecht",
    "Karl Wilhelm Friedrich Schlegel", "Marie von Ebner-Eschenbach", "Miguel de Cervantes", "Miguel de Unamuno",
    "Leonardo da Vinci", "Michelangelo", "Pablo Picasso", "Vincent Van Gogh",
    "Paul Cezanne", "Georgia O'Keeffe", "Ansel Adams", "Frank Lloyd Wright",
    "Albert Einstein", "Charles Darwin", "Thomas Huxley", "Louis Pasteur",
    "Marie Curie", "Stephen Hawking", "Jonas Salk", "James D. Watson",
    "Galileo Galilei", "Carl Sagan",
}

# 少数以格言/演说见长的政治家（其余政治家一律不入选）
STATESMEN = {
    "Benjamin Franklin", "Thomas Jefferson", "Abraham Lincoln",
    "John Adams", "James Madison", "Patrick Henry",
    "George Washington", "Theodore Roosevelt", "Franklin D. Roosevelt",
    "Eleanor Roosevelt", "Winston Churchill", "Benjamin Disraeli",
    "Charles de Gaulle", "Napoleon Bonaparte", "Napoleon",
    "Julius Caesar", "Pericles", "Herodotus",
    "Edward Gibbon", "Thomas B. Macaulay", "Nelson Mandela",
    "Mahatma Gandhi", "Jawaharlal Nehru", "Martin Luther King Jr.",
    "Martin Luther King, Jr.", "Frederick Douglass", "Desmond Tutu",
    "Anwar Sadat", "Yitzhak Rabin", "Shimon Peres",
    "Harry S. Truman", "John F. Kennedy", "Dwight D. Eisenhower",
    "Calvin Coolidge", "Adlai E. Stevenson", "Hubert H. Humphrey",
    "Harold Wilson", "Woodrow Wilson", "Lyndon B. Johnson",
}

# 涉及敏感历史人物、争议言论或不当类比的作者整体排除
EXCLUDED_AUTHORS = {"James D. Watson", "Dalai Lama", "Aung San Suu Kyi", "Gloria Steinem", "Margaret Thatcher", "Marian Wright Edelman", "Betty Friedan", "Mary Wollstonecraft", "Indira Gandhi", "Golda Meir", "Abigail Adams"}
ALLOWED_AUTHORS = (QUALITY_AUTHORS | STATESMEN) - EXCLUDED_AUTHORS

BAD_RE = re.compile(
    r"\b(movie|movies|film|films|TV|television|Hollywood|Broadway|celebrity|celebrities|interview|album|albums|song|songs|band|tour|concert|Twitter|Facebook|Instagram|internet|website|computer|computers|email|cellphone|phone|YouTube|Google|Microsoft|CEO|startup|startups|app|apps|blog|podcast|football|basketball|baseball|golf|tennis|Olympic|championship|actor|actress|sitcom|cartoon|comic|comics|superhero|show business|Wikipedia|iPhone|iPod|iPad|eBay|LinkedIn|Reddit|TikTok|bawdy|brothel|prostitute|whore|rape|raped|rapist|naked|nude|breast|bosom|buttocks|damn|shit|asshole|bastard|piss|crap|porn|pornography)\b",
    re.I,
)
NARR_RE = re.compile(
    r"\b(said|says|asked|replied|told|the year was|chapter|page \d|once upon|one day|last night|yesterday morning)\b",
    re.I,
)
FIRST_PERSON_RE = re.compile(r"\b(I|I'm|I've|I'd|I'll|me|my|mine|myself)\b")
DARK_RE = re.compile(
    r"\b(death|dead|die|dies|died|dying|kill|kills|killed|killing|murder|suicide|grave|graves|funeral|corpse|blood|bloody|war|wars|army|armies|soldier|soldiers|battle|battles|enemy|enemies|gun|guns|weapon|weapons|slave|slaves|slavery|hell|devil|sin|sins|sinner|sinners)\b",
    re.I,
)
POLITICS_RE = re.compile(
    r"\b(government|governments|politics|political|politician|politicians|president|presidents|congress|senate|senator|election|elections|vote|votes|voters|parliament|prime minister|democracy|democratic|republican|law|laws|legal|court|courts|nation|nations|country|countries|america|american|americans|religion|religions|religious|church|churches|god|gods|prayer|prayers|pray|faith|heaven|bible|christian|christians|christianity|jesus|islam|muslim|jewish|jew|buddhism|hindu|soul|souls|satan|prophet|priest|pope|minister|pastor|tyranny|revolution|communism|socialism|capitalism|marx|marxist|imperialism|colonial|racism|racist|feminism|feminist|abortion|trump|biden|obama|clinton|bush|reagan|thatcher|stalin|lenin|hitler|nazi|fascist|gay|homosexual)\b",
    re.I,
)
MONEY_RE = re.compile(
    r"\b(money|dollar|dollars|wealth|riches|profit|profits|economy|economic|economics|market|markets|trade|business|businesses|bank|banks|debt|tax|taxes)\b",
    re.I,
)
# 人工复核时剔除的争议/失当句子
DROP_TEXTS = {
    "As to marriage or celibacy, let a man take which course he will, he will be sure to repent.",
    "All the reasonings of men are not worth one sentiment of women.",
    "The opera is to music what a bawdy house is to a cathedral.",
}


def normalize(text: str) -> str:
    return " ".join(text.split()).strip()


def dedupe_key(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "", unicodedata.normalize("NFKC", text).casefold())


def is_quality_quote(text: str, author: str) -> bool:
    if author not in ALLOWED_AUTHORS:
        return False
    if text in DROP_TEXTS:
        return False
    if FIRST_PERSON_RE.search(text):
        return False
    if BAD_RE.search(text) or NARR_RE.search(text) or DARK_RE.search(text):
        return False
    if POLITICS_RE.search(text) or MONEY_RE.search(text):
        return False
    if not 40 <= len(text) <= 120 or "!" in text:
        return False
    if re.search(r"(\.\.\.|…)\s*[\"']?$", text):
        return False
    return True


def main() -> None:
    rows: list[tuple[str, str]] = []
    seen: set[str] = set()
    for name, url, quote_field in SOURCES:
        cached = CACHE / f"{name}.parquet"
        if not cached.exists():
            CACHE.mkdir(parents=True, exist_ok=True)
            urlretrieve(url, cached)
        for record in pq.read_table(cached, columns=[quote_field, "author"]).to_pylist():
            text = normalize(record[quote_field] or "")
            author = normalize(record["author"] or "")
            if not 30 <= len(text) <= 120 or not author or len(author) > 80:
                continue
            if not re.search(r"[.!?…][”“\"'’]?$", text) or not re.search(r"[A-Za-z]", text):
                continue
            key = dedupe_key(text)
            if not key or key in seen:
                continue
            seen.add(key)
            rows.append((text, author))

    if len(rows) < COUNT:
        raise SystemExit(f"only {len(rows)} candidates, expected at least {COUNT}")
    rows.sort(key=lambda row: (row[0].casefold(), row[1].casefold()))
    sample = random.Random(SEED).sample(rows, COUNT)

    accepted = sorted(
        (row for row in sample if is_quality_quote(*row)),
        key=lambda row: (row[1].casefold(), row[0].casefold()),
    )
    selected: list[tuple[str, str]] = []
    seen_keys: set[str] = set()
    per_author: dict[str, int] = {}
    for text, author in accepted:
        key = dedupe_key(text)
        if key in seen_keys or per_author.get(author, 0) >= MAX_PER_AUTHOR:
            continue
        seen_keys.add(key)
        per_author[author] = per_author.get(author, 0) + 1
        selected.append((text, author))

    lines = [
        "/**",
        " * 英文摘句数据（质量筛选后保留，请勿手改）。",
        " *",
        " * 数据来源：c2p-cmd/Good-Quotes-Authors（MIT License）",
        " * https://huggingface.co/datasets/c2p-cmd/Good-Quotes-Authors",
        " * 筛选：在原 5000 条随机抽样中，按作者白名单（先哲、文学家、科学家、政治家等约 260 位）",
        " * + 文本规则（排除第一人称自述、访谈叙事、娱乐/政治/宗教/金钱等易过时或敏感话题、",
        " * 过短或过长、感叹号/省略号结尾）过滤，并按作者限流（每人最多 6 条）、去重，",
        " * 共保留 %d 条（%d 位作者）。" % (len(selected), len(per_author)),
        " * 第三列为中文译文，沿用 scripts/translate-builtin-english.py 的机器翻译结果（仅供参考）。",
        " */",
        "export type BuiltinEnglishSeed = readonly [text: string, author: string, translation: string];",
        "",
        "export const BUILTIN_ENGLISH: readonly BuiltinEnglishSeed[] = [",
    ]
    translations = {}
    if OUT.exists():
        for line in OUT.read_text(encoding="utf-8").splitlines():
            stripped = line.strip()
            if stripped.startswith("[") and stripped.endswith("],"):
                try:
                    fields = json.loads(stripped[:-1])
                except json.JSONDecodeError:
                    continue
                if isinstance(fields, list) and len(fields) == 3:
                    translations[fields[0]] = fields[2]
    lines += [
        "  [%s]," % ", ".join(json.dumps(x, ensure_ascii=False) for x in (*row, translations.get(row[0], "")))
        for row in selected
    ]
    lines += ["];", ""]
    OUT.write_text("\n".join(lines), encoding="utf-8")
    print(f"wrote {len(selected)} quality-filtered quotes from {len(sample)} sampled candidates to {OUT}")


if __name__ == "__main__":
    main()
