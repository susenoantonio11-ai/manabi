"""Data tiruan pengayaan untuk provider mock (test dan demo lokal tanpa API key).

Isi sengaja diberi awalan [MOCK] supaya tidak pernah tertukar dengan penjelasan sungguhan."""
import re


def _options(user_content: str) -> list[str]:
    return re.findall(r"^\d+\. (.+)$", user_content, flags=re.M)


def _key(user_content: str) -> int | None:
    m = re.search(r"<answer_key[^>]*>(\d+)</answer_key>", user_content)
    return int(m.group(1)) if m else None


def mock_kanji(user_content: str):
    from app.ai.kanji_study import Example, KanjiStudy, RelatedKanji, Tip, WordItem
    import re
    m = re.search(r"<kanji>(.)</kanji>", user_content)
    ch = m.group(1) if m else "字"
    return KanjiStudy(
        meaning_id="[MOCK] membalik, mengubah",
        explanation_id=f"[MOCK] Kanji {ch} dipakai untuk makna membalik atau mengubah arah.",
        examples=[Example(ja=f"ページを{ch}す。", id="[MOCK] Membalik halaman.")],
        synonyms=[WordItem(word="変更", reading="へんこう", meaning_id="[MOCK] perubahan")],
        antonyms=[],
        related_kanji=[RelatedKanji(character="番", reason_id="[MOCK] bentuk kiri mirip")],
        tips=[Tip(title="[MOCK] Perhatikan konteks", body="[MOCK] Lihat kata di sekitarnya.")],
    )


def mock_collect(user_content: str):
    import re

    from app.ai.collect_study import CollectStudy, Example, WordMeaning
    m = re.search(r"<term>(.*?)</term>", user_content)
    term = m.group(1) if m else "語"
    has_ctx = "<context>" in user_content
    has_dict = "<dictionary></dictionary>" not in user_content
    return CollectStudy(
        meaning_id=f"[MOCK] arti {term}",
        context_meaning_id=f"[MOCK] Di kalimat ini {term} berarti contoh." if has_ctx else "",
        sentence_translation_id="[MOCK] Terjemahan kalimat konteks." if has_ctx else "",
        usage_id="[MOCK] Dipakai dalam bahasa tulisan.",
        examples=[Example(ja=f"{term}の例文{i}です。", id=f"[MOCK] Contoh {i}.") for i in (1, 2, 3)],
        collocations=[WordMeaning(word=f"{term}を見る", meaning_id="[MOCK] kolokasi")],
        synonyms=[], antonyms=[],
        reading_guess="" if has_dict else "もっく", pos_guess="" if has_dict else "noun",
        uncertain=[],
    )


def mock_grammar_extraction(user_content: str, scan: bool):
    """Tiruan tahap 1: teks memakai detektor aturan, scan memberi satu pola tetap.
    Perkiraan level tiruan: level dokumen bila ada, selain itu N2 dengan confidence rendah (harus direview)."""
    from app.ai.grammar_study import FoundPattern, GrammarExtraction, IgnoredItem, SourceExample
    if scan:
        return GrammarExtraction(
            transcribed_text="[MOCK] N1 文法\n～ないことには：kalau tidak ... maka tidak\n例：実際に見ないことには、何とも言えない。",
            patterns=[FoundPattern(
                pattern="～ないことには", reading="ないことには", meaning_source="kalau tidak ... maka tidak",
                explanation_source="", formation_source="",
                examples=[SourceExample(ja="実際に見ないことには、何とも言えない。", translation="")],
                level_in_document=0, level_evidence="", predicted_level=2, level_confidence=0.55,
                confidence=0.7, page=0, section="")],
            ignored=[IgnoredItem(text="[MOCK] judul halaman", kind="heading")])
    from app.services.grammar_rule_extractor import extract
    body = user_content.split("<document>", 1)[-1].rsplit("</document>", 1)[0]
    res = extract(body)
    for p in res.patterns:
        if p.level_in_document:
            p.predicted_level, p.level_confidence = p.level_in_document, 0.9
        else:
            p.predicted_level, p.level_confidence = 2, 0.6
    return res


def mock_grammar_enrichment(user_content: str):
    from app.ai.grammar_study import EnrichedPattern, EnrichExample, GrammarEnrichment, SimilarPattern
    items = []
    for key, body in re.findall(r'<pattern key="(.*?)">(.*?)</pattern>', user_content, flags=re.S):
        src_ex = re.findall(r"^- (.+?)(?: \((.*)\))?$", body.split("examples:", 1)[-1], flags=re.M)
        examples = [EnrichExample(ja=ja, id=f"[MOCK] Terjemahan contoh {i + 1}.", en=f"[MOCK] Example translation {i + 1}.")
                    for i, (ja, _) in enumerate(src_ex[:3])]
        fillers = ["毎日図書館で日本語を勉強する。", "先生に質問してから、宿題を始めた。", "雨が降っても試合は行われる。"]
        while len(examples) < 3:
            n = len(examples) + 1
            examples.append(EnrichExample(ja=fillers[n - 1], id=f"[MOCK] Contoh buatan AI {n}.", en=f"[MOCK] AI example {n}."))
        core = key.replace("～", "").replace("〜", "")
        items.append(EnrichedPattern(
            key=key, reading=core, category="[MOCK] Penekanan", meaning_id=f"[MOCK] arti {core}",
            meaning_en=f"[MOCK] meaning of {core}", explanation_id=f"[MOCK] Penjelasan pola {key}.",
            explanation_en=f"[MOCK] Explanation of {key}.", formation=f"V-る / N + {core}", connections="N, V-る",
            usage_notes="[MOCK] Dipakai dalam tulisan.", nuance="[MOCK] Nuansa tegas.", formality="formal",
            similar=[SimilarPattern(pattern="～にすぎない", difference_id="[MOCK] Bedanya mengecilkan arti.")],
            common_mistakes="[MOCK] Tertukar dengan pola mirip.", exam_tips="[MOCK] Perhatikan kata sebelum pola.",
            examples=examples, predicted_level=2, level_confidence=0.6))
    return GrammarEnrichment(items=items)


def _mock_board(text: str) -> dict[str, list[tuple[str, str]]]:
    """Baris <board> per jenis: {ARTI: [(tulisan, arti)]}."""
    import re
    found = re.search(r"<board>\n(.*?)\n</board>", text, re.S)
    out: dict[str, list[tuple[str, str]]] = {}
    for name, line in re.findall(r"^\d+\. (ARTI|使い方|作り方|例文|コツ): (.+)$", found[1] if found else "", re.M):
        a, _, b = line.partition(" | ")
        out.setdefault(name, []).append((a, b))
    return out


def mock_explainer(user_content: str):
    """Naskah tiruan yang mengikuti data materi (jumlah contoh/soal dan kunci) supaya alur review bisa diuji."""
    import re
    from app.ai.explainer import ExplainerScript, LangText, Scene

    def say(what: str) -> LangText:
        return LangText(id=f"[MOCK] {what}. Perhatikan papan tulis.", ja="[MOCK] ここを見てください。いっしょに読みましょう。",
                        en=f"[MOCK] {what}. Look at the board.")
    board = _mock_board(user_content)
    form, means = "。".join(a for a, _ in board.get("作り方", [])), re.search(r"^Arti: [^|]*\| (.+)$", user_content, re.M)
    pattern = say("Makna dan rumus")
    pattern.id += f" Artinya {board['ARTI'][0][0]}." if "ARTI" in board else ""
    pattern.en += f" It means {means[1]}." if means else ""
    if form:
        pattern = LangText(**{k: f"{v} {form}。" for k, v in pattern.model_dump().items()})
    scenes = [Scene(kind="intro", say=say("Pembukaan")), Scene(kind="pattern", say=pattern)]
    for text, _ in board.get("使い方", []):
        scenes.append(Scene(kind="points", points=[LangText(id=text, ja="[MOCK] 使い方", en="[MOCK] Usage")], say=LangText(id=text, ja="[MOCK] 使い方", en="[MOCK] Usage")))
    for n, ja, tid, ten in re.findall(r"^CONTOH (\d+): (.*?) \| (.*?) \| (.*)$", user_content, re.M)[:3]:
        scenes.append(Scene(kind="example", ref=int(n), say=LangText(id=f"[MOCK] {ja} {tid}", ja=f"[MOCK] {ja}", en=f"[MOCK] {ja} {ten}")))
    if "PERBANDINGAN 1:" in user_content:
        scenes.append(Scene(kind="compare", ref=1, say=say("Perbandingan")))
    key = re.search(r"SOAL 1(?: \[SUSUN KALIMAT, tanda bintang di slot (\d+) dari (\d+)\])?:.*?KUNCI: (\d+)", user_content, re.S)
    if key:
        answer = int(key.group(3))
        scenes.append(Scene(kind="question", ref=1, say=say("Baca soal")))
        if key.group(1):
            order = [n for n in range(1, int(key.group(2)) + 1) if n != answer]
            order.insert(int(key.group(1)) - 1, answer)
            scenes.append(Scene(kind="arrange", ref=1, order=order, say=say("Susun kalimat")))
        scenes.append(Scene(kind="answer", ref=1, focus_option=answer, say=say("Jawaban")))
    point = LangText(id="[MOCK] Ingat rumusnya.", ja="[MOCK] 形をおぼえましょう。", en="[MOCK] Remember the form.")
    scenes.append(Scene(kind="summary", points=[point], say=point))
    return ExplainerScript(scenes=scenes)


def mock_video_script(text: str):
    import re

    from app.ai.video_script import VideoScript, VideoScriptPart
    ex = re.search(r"CONTOH 1: ([^|]+)", text)
    parts = [VideoScriptPart(kind="intro", text="今日の文法を勉強します。"), VideoScriptPart(kind="pattern", text="意味と作り方を説明します。")]
    if ex:
        parts.append(VideoScriptPart(kind="example", ref=1, text=f"例文です。{ex.group(1).strip()}"))
    return VideoScript(parts=[*parts, VideoScriptPart(kind="summary", text="まとめです。たくさん使ってください。")])


def mock_quiz(user_content: str):
    """Soal tiruan yang lolos pemeriksaan isi, satu untuk setiap jenis yang diminta."""
    import re
    from app.ai.quiz import KINDS, QuizBatch, QuizQuestion
    out = []
    used = user_content.count("\n- ")
    for i, kind in enumerate(re.findall(r"^\d+\. kind=(\w+)", user_content, re.M), used + 1):
        k = KINDS[kind]
        stem, target, order = f"[MOCK] {i}番の話で、二人は何と言っていますか。", "", []
        passage = f"女：明日の会議は{i}時からですね。\n男：いいえ、午後からです。" if k.category == "listening" else f"明日の会議は{i}時から始まります。（　　）、資料を読んでください。"
        options = [f"会議の話{n}" for n in "一二三四"][:k.options]
        if kind == "sentence_order":
            stem, options, order = f"[MOCK{i}] 日本へ ＿＿ ＿＿ ★ ＿＿ です。", ["行き", "友だちと", "たい", "いっしょに"], [2, 4, 1, 3]
        elif kind == "usage":
            stem = target = f"会議{i}"
        elif k.target:
            stem, target = f"[MOCK{i}] 明日、会議があります。", "会議"
        elif k.blank and not k.passage:
            stem = f"[MOCK{i}] 明日、（　　）があります。"
        out.append(QuizQuestion(kind=kind, passage_ja=passage if k.passage else "", stem_ja=stem, target_text=target, options=options, answer=1, order=order,
                                translation_id="[MOCK] Besok ada rapat.", explanation_id="[MOCK] Isi teksnya membahas rapat.",
                                option_notes=[f"[MOCK] Catatan {o}" for o in options], key_point="[MOCK] Perhatikan waktunya."))
    return QuizBatch(questions=out)


def mock_quiz_check(user_content: str):
    """Pemeriksa tiruan: jawaban soal pertama di setiap kelompok dibuat ragu supaya tampilan "berbeda" bisa diuji."""
    from app.ai.quiz import CheckedAnswer, QuizCheck
    out = []
    for n, body in enumerate(user_content.split("SOAL ")[1:], 1):
        lines = [x for x in body.splitlines() if x[:3] in ("1. ", "2. ", "3. ", "4. ")]
        right = next((i for i, x in enumerate(lines, 1) if x[3:] in ("会議の話一", "行き")), 0)
        out.append(CheckedAnswer(n=n, answer=right, others=[2 if right == 1 else 1] if n == 1 and len(lines) == 4 else [],
                                 problem="[MOCK] Dua pilihan bisa dianggap benar." if n == 1 and len(lines) == 4 else ""))
    return QuizCheck(answers=out)


def mock_answer_why(user_content: str):
    from app.ai.answer_why import AnswerWhy, AnswerWhyBatch
    out = []
    for n, body in enumerate(re.split(r"^SOAL \d+$", user_content, flags=re.M)[1:], 1):
        key = re.search(r"^KUNCI: \d+\. (.*)$", body, re.M).group(1)
        count = len(re.findall(r"^[1-6]\. ", body, re.M))
        out.append(AnswerWhy(n=n, explanation_id=f"[MOCK] {key} cocok dengan kalimatnya.", option_notes=[f"[MOCK] Catatan pilihan {i}." for i in range(1, count + 1)],
                             key_point="[MOCK] Perhatikan kata di sekitarnya.", translation_id="[MOCK] Terjemahan soalnya."))
    return AnswerWhyBatch(answers=out)


def mock_pattern_tip(user_content: str):
    """Pola yang rumusnya memuat 普通形 dibuat ragu supaya tampilan "perlu dilihat" bisa diuji."""
    from app.ai.pattern_tip import PatternTipBatch, PatternTipText
    out = []
    for n, body in enumerate(re.split(r"^POLA \d+$", user_content, flags=re.M)[1:], 1):
        name = re.search(r"^Pola: (.*)$", body, re.M).group(1)
        out.append(PatternTipText(n=n, id=f"[MOCK] Lihat bentuk kata tepat sebelum {name}.", en=f"[MOCK] Check the word form right before {name}.", ja=f"[MOCK] {name}のすぐ前の形を見ましょう。"))
    return PatternTipBatch(tips=out)


def mock_pattern_check(user_content: str):
    from app.ai.pattern_tip import PatternTipCheck, PatternTipChecks
    parts = re.split(r"^POLA \d+$", user_content, flags=re.M)[1:]
    return PatternTipChecks(checks=[PatternTipCheck(n=n, ok="普通形" not in x, problem="[MOCK] Triknya terlalu mutlak." if "普通形" in x else "") for n, x in enumerate(parts, 1)])


def mock_for(schema, user_content: str):
    from app.ai.pattern_tip import PatternTipBatch, PatternTipChecks
    if schema is PatternTipBatch:
        return mock_pattern_tip(user_content)
    if schema is PatternTipChecks:
        return mock_pattern_check(user_content)
    from app.ai.answer_why import AnswerWhyBatch
    if schema is AnswerWhyBatch:
        return mock_answer_why(user_content)
    from app.ai.quiz import QuizBatch, QuizCheck
    if schema is QuizBatch:
        return mock_quiz(user_content)
    if schema is QuizCheck:
        return mock_quiz_check(user_content)
    from app.ai.video_script import VideoScript
    if schema is VideoScript:
        return mock_video_script(user_content)
    from app.ai.script_style import ScriptStyle, StyleLine
    if schema is ScriptStyle:
        n = user_content.count("\n") - 1
        return ScriptStyle(lines=[StyleLine(n=i, tone=("warm", "happy", "calm")[i % 3], gesture="open arms" if i == 1 else None, pause=i == 2) for i in range(1, n + 1)])
    from app.ai.explainer import ExplainerScript
    if schema is ExplainerScript:
        return mock_explainer(user_content)
    from app.ai.lesson_topic import LessonTopicDraft, TopicItem
    if schema is LessonTopicDraft:
        listed = "KOSAKATA" in user_content or "HURUF DASAR" in user_content
        text = "" if listed else "駅前に新しい図書館ができました。\n毎日、朝九時に開きます。\n静かで、とても明るいです。"
        return LessonTopicDraft(meaning_id="[MOCK] Perpustakaan baru di depan stasiun.", meaning_en="[MOCK] A new library near the station.", text_ja=text,
                                translation_id="" if listed else "[MOCK] Ada perpustakaan baru di depan stasiun.", translation_en="" if listed else "[MOCK] There is a new library.",
                                items=[TopicItem(ja=w, id=f"[MOCK] {m}", en=f"[MOCK] {e}") for w, m, e in (("図書館", "perpustakaan", "library"), ("駅前", "depan stasiun", "in front of the station"))])
    from app.ai.question_lang import QuestionNotes
    if schema is QuestionNotes:
        import json
        lang = user_content.split("\n", 1)[0]
        src = json.loads(user_content.split("<notes>", 1)[-1].rsplit("</notes>", 1)[0])
        tr = lambda x: f"[MOCK {lang}] {x}" if x else ""  # noqa: E731
        return QuestionNotes(why=tr(src["why"]), meaning=tr(src["meaning"]), points=[tr(x) for x in src["points"]], options=[tr(x) for x in src["options"]])
    from app.ai.study_reader import ComprehensiveExplanation, GrammarPoint, ReaderTranslation, VocabPoint
    if schema is ReaderTranslation:
        body = user_content.split("<sentences>", 1)[-1].rsplit("</sentences>", 1)[0]
        n = len([x for x in body.splitlines() if x.strip()])
        return ReaderTranslation(translations=[f"[MOCK] Terjemahan kalimat {i + 1}." for i in range(n)])
    if schema is ComprehensiveExplanation:
        return ComprehensiveExplanation(
            summary="[MOCK] Ringkasan isi teks.", question_type="[MOCK] 内容理解（短文）",
            grammar=[GrammarPoint(pattern="〜ため", meaning="[MOCK] karena", in_text="しょうしつのため",
                                  explanation="[MOCK] Menyatakan alasan.")],
            vocabulary=[VocabPoint(word="図書館", reading="としょかん", meaning="[MOCK] perpustakaan")],
            tips=["[MOCK] Baca pertanyaan dulu.", "[MOCK] Cari kata kunci di teks."],
            strategy="[MOCK] Cocokkan pilihan dengan kalimat kedua.")
    from app.ai.collect_study import CollectStudy
    from app.ai.kanji_study import KanjiStudy
    if schema is KanjiStudy:
        return mock_kanji(user_content)
    if schema is CollectStudy:
        return mock_collect(user_content)
    from app.ai.mock_analysis import MockAnalysis, Recommendation
    if schema is MockAnalysis:
        return MockAnalysis(
            summary="[MOCK] Analisis contoh. Skor di atas adalah estimasi, bukan skor resmi JLPT.",
            strengths=["[MOCK] Kekuatan contoh."], weaknesses=["[MOCK] Kelemahan contoh."],
            recommendations=[Recommendation(title="[MOCK] Ulangi soal yang salah", detail="[MOCK] Detail.",
                                            category="general")])
    from app.ai.site_guide import GuideReply
    from app.ai.enrichment import (
        AssistResult, Enrichment, GrammarItem, KanjiItem, OptionNote, PatternSegment, ReadingGuide, SentencePattern,
        TutorReply, VocabItem,
    )
    if schema is Enrichment:
        opts = _options(user_content) or ["-", "-"]
        pos = _key(user_content) or 1
        return Enrichment(
            translation_id="[MOCK] Terjemahan contoh.",
            sentence_analysis_id="[MOCK] Uraian struktur kalimat.",
            answer_position=pos,
            correct_explanation_id=f"[MOCK] Pilihan {pos} benar karena contoh.",
            option_notes=[OptionNote(position=i, note_id=f"[MOCK] Catatan pilihan {i}.") for i in range(1, len(opts) + 1)],
            vocabulary=[VocabItem(word="納得", reading="なっとく", meaning_id="[MOCK] mengerti dan menerima")],
            grammar=[GrammarItem(pattern="〜ものの", meaning_id="[MOCK] walaupun", explanation_id="[MOCK] konsesi",
                                 example_ja="行ったものの、会えなかった。", example_id="[MOCK] Walaupun pergi, tidak bertemu.")],
            strategy_id="[MOCK] Baca seluruh kalimat dulu.",
            key_points=["[MOCK] Poin kunci 1.", "[MOCK] Poin kunci 2."],
            kanji=[KanjiItem(character="納", onyomi=["ノウ", "ナッ"], kunyomi=["おさ.める"], meaning_id="[MOCK] menyimpan",
                             words=["納得(なっとく)"])],
            sentence_pattern=SentencePattern(
                formula="[MOCK] A ものの、B", clue_id="[MOCK] Kata sebelum kurung.",
                breakdown=[PatternSegment(segment_ja="行った", role_id="[MOCK] klausa A"),
                           PatternSegment(segment_ja="ものの", role_id="[MOCK] penghubung konsesif")],
            ) if "<category>grammar" in user_content else None,
            reading_guide=ReadingGuide(
                main_idea_id="[MOCK] Gagasan utama.", paragraph_summaries=["[MOCK] Paragraf 1."],
                question_focus_id="[MOCK] Fokus soal.", evidence_ja="[MOCK]", evidence_id="[MOCK] Bukti.",
                signal_words=["しかし"],
            ) if "<category>reading" in user_content else None,
            image_explanation_id="[MOCK] Gambar menunjukkan empat tempat." if "<image_attached/>" in user_content else None,
            confidence=0.5,
        )
    if schema is AssistResult:
        return AssistResult(category="grammar", question_type="fill_blank", difficulty=3,
                            translation_id="[MOCK] Terjemahan.", explanation_id="[MOCK] Penjelasan.",
                            suggested_position=1, issues=[], grammar_patterns=["〜ものの"])
    from app.ai.kanji_origin import KanjiOriginTranslation
    if schema is KanjiOriginTranslation:
        body = user_content.split("<origin>", 1)[-1].split("</origin>", 1)[0].strip()
        return KanjiOriginTranslation(text=f"[MOCK] Terjemahan asal-usul: {body[:200]}")
    if schema is GuideReply:
        last = user_content.rsplit("<visitor>", 1)[-1].split("</visitor>", 1)[0].strip()
        return GuideReply(reply=f"[MOCK] **Kamu bertanya:** {last[:200]}", links=["register", "tidak-ada", "program"])
    if schema is TutorReply:
        last = user_content.rsplit("<student>", 1)[-1].split("</student>", 1)[0].strip()
        return TutorReply(reply=f"[MOCK] Kamu bertanya: {last[:200]}")
    raise NotImplementedError(f"Mock untuk {schema.__name__} belum tersedia")


def mock_transcript():
    from app.ai.transcription import Segment, Transcript, TranscriptVocab
    return Transcript(
        segments=[Segment(start=0, end=1.0, speaker="女", text_ja="[MOCK] すみません、会議室はどこですか。"),
                  Segment(start=1.0, end=2.0, speaker="男", text_ja="[MOCK] 三階の奥です。")],
        vocabulary=[TranscriptVocab(word="会議室", reading="かいぎしつ", meaning_id="[MOCK] ruang rapat")],
        summary_id="[MOCK] Seorang perempuan menanyakan letak ruang rapat.")


def mock_vocab_translation(user_content: str):
    """Tiruan terjemahan kosakata: satu item per baris [n] dengan arti Inggris disalin berlabel [MOCK]."""
    import re

    from app.ai.vocab_translate import TranslatedItem, VocabTranslation
    items = []
    for m in re.finditer(r"^\[(\d+)\] (\S+) .*?\| EN: ([^|\n]+)(\| contoh: ([^|\n]+))?", user_content, re.M):
        items.append(TranslatedItem(index=int(m.group(1)), meaning_id=f"[MOCK] arti {m.group(3).strip()[:60]}",
                                    example_id="[MOCK] terjemahan contoh" if m.group(5) else ""))
    return VocabTranslation(items=items)


def mock_glosses(user_content: str):
    """Tiruan terjemahan Kamus: arti Inggris disalin berlabel [MOCK]."""
    import re

    from app.ai.dictionary import GlossItem, Glosses
    return Glosses(items=[
        GlossItem(index=int(m.group(1)), meaning=f"[MOCK] {m.group(2).strip()[:60]}", example="[MOCK] terjemahan contoh" if m.group(3) else "")
        for m in re.finditer(r"^\[(\d+)\] .*?\| EN: ([^|\n]+)(\| contoh: )?", user_content, re.M)])


def mock_kanji_translation(user_content: str):
    """Tiruan terjemahan kanji: arti Inggris disalin berlabel [MOCK], jumlah kata/kalimat sesuai input."""
    import re

    from app.ai.kanji_translate import KanjiTranslatedItem, KanjiTranslation
    items = []
    for block in re.split(r"(?m)^(?=\[\d+\] )", user_content.split("<kanji>", 1)[-1]):
        m = re.match(r"\[(\d+)\] (\S) \| EN: ([^\n]+)", block)
        if not m:
            continue
        nw = len(re.findall(r"(?m)^  kata: ", block))
        ns = len(re.findall(r"(?m)^  kalimat: ", block))
        items.append(KanjiTranslatedItem(index=int(m.group(1)), meaning_id=f"[MOCK] {m.group(3).strip()[:40]}",
                                         words_id=[f"[MOCK] arti kata {i + 1}" for i in range(nw)],
                                         sentences_id=[f"[MOCK] terjemahan kalimat {i + 1}" for i in range(ns)]))
    return KanjiTranslation(items=items)


def mock_board_notes(content: str):
    """Tiruan: baris dan kalimat yang berbagi paling banyak kata (minimal dua) dianggap membahas hal yang sama."""
    import re

    from app.ai.board_notes import BoardNotes, NotePair

    def rows(tag: str) -> list[tuple[int, set[str]]]:
        body = content.split(f"<{tag}>")[1].split(f"</{tag}>")[0]
        return [(int(m[1]), set(re.findall(r"[a-z]{4,}", m[2].lower())) - {"saya"}) for m in re.finditer(r"^(\d+)\. (.*)$", body, re.M)]
    said = rows("speech")
    out = []
    for n, words in rows("lines"):
        best = max(said, key=lambda s: len(s[1] & words), default=(0, set()))
        out.append(NotePair(line=n, sentence=best[0] if len(best[1] & words) >= 2 else 0))
    return BoardNotes(pairs=out)


def mock_board_sheet(content: str):
    """Tiruan: arti dan rumus ditambahkan, kalimat Jepang yang memuat pola menjadi contoh, kalimat "digunakan" menjadi kegunaan."""
    import re

    from app.ai.board_assistant import BoardLine, BoardSheet
    topic = re.sub(r"[～〜].*?(?=[ぁ-ん一-鿿])|（.*", "", content.split("<topic>")[1].split("</topic>")[0])
    said = [(int(m[1]), m[2]) for m in re.finditer(r"^(\d+)\. (.*)$", content.split("<speech>")[1], re.M)]
    use = [BoardLine(role="text", text=t, sentence=n) for n, t in said if "digunakan" in t or "強調" in t][:2]
    ex = [BoardLine(role="example", text=t, sentence=n) for n, t in said if topic in t and not re.search(r"[a-z]{3}|文法|テーマ", t)][:4]
    return BoardSheet(lines=[BoardLine(role="meaning", text="[MOCK] arti pola", sentence=0), *use, BoardLine(role="when", text="Saat meminta izin", sentence=0), BoardLine(role="form", text="動詞て形 ＋ もいいですか", sentence=0),
                             BoardLine(role="group", text="2グループ: る → て", sentence=0), BoardLine(role="change", text="食べる→食べて", sentence=0), *ex,
                             BoardLine(role="example", text="これは動画にない例文です。", sentence=0)], sketch="camera")


def mock_subtitles(user_content: str):
    import re

    from app.ai.subtitles import Subtitles
    lang = re.search(r"Bahasa target: (.+)", user_content)[1]
    body = user_content.rsplit("<lines>", 1)[1].split("</lines>")[0]
    return Subtitles(lines=[{"n": int(n), "text": f"[MOCK {lang}] {t}"} for n, t in re.findall(r"^(\d+)\. (.+)$", body, re.M)])
