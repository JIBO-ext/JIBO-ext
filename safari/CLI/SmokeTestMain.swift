import Foundation
import Translation
import FoundationModels

@main
struct SmokeTestMain {
    static func fail(_ message: String) -> Never {
        fputs("FAIL: \(message)\n", stderr)
        exit(1)
    }

    static func main() async {
        // 1. LanguageNormalizer checks (excluding Simplified Chinese)
        assert(LanguageNormalizer.normalize("zh-TW") == "zh-Hant", "zh-TW -> zh-Hant")
        assert(LanguageNormalizer.normalize("zh-HK") == "zh-Hant", "zh-HK -> zh-Hant")
        assert(LanguageNormalizer.normalize("zh-Hant") == "zh-Hant", "zh-Hant -> zh-Hant")
        assert(LanguageNormalizer.normalize("zh-CN") == nil, "zh-CN excluded")
        assert(LanguageNormalizer.normalize("zh-SG") == nil, "zh-SG excluded")
        assert(LanguageNormalizer.normalize("zh-Hans") == nil, "zh-Hans excluded")
        assert(LanguageNormalizer.normalize("zh") == nil, "bare zh excluded")
        assert(LanguageNormalizer.normalize("nb") == "no", "nb -> no")
        assert(LanguageNormalizer.normalize("und") == nil, "und excluded")
        print("[1/5] LanguageNormalizer assertions passed.")

        // 2. Capabilities check
        let caps = await AIBridge.shared.handle(["action": "capabilities"])
        let transLangs = (caps["translatorLanguages"] as? [String]) ?? []
        let modelLangs = (caps["modelLanguages"] as? [String]) ?? []
        if transLangs.count < 15 { fail("Expected >= 15 translator languages, got \(transLangs.count)") }
        if modelLangs.count < 10 { fail("Expected >= 10 Apple Intelligence languages, got \(modelLangs.count)") }
        if !transLangs.contains("zh-Hant") || !modelLangs.contains("zh-Hant") {
            fail("Expected zh-Hant in both translatorLanguages and modelLanguages")
        }
        if transLangs.contains("zh") || modelLangs.contains("zh") {
            fail("Simplified Chinese 'zh' must not be present")
        }
        print("[2/5] Capabilities passed: \(transLangs.count) translation langs, \(modelLangs.count) AI model langs.")

        // 3. Local fonts check
        let fontsReply = await AIBridge.shared.handle(["action": "local-fonts"])
        let families = (fontsReply["families"] as? [String]) ?? []
        if families.isEmpty { fail("Expected non-empty macOS font families") }
        print("[3/5] Local fonts passed: \(families.count) families.")

        // 4. Live Apple Translation check (es -> en if installed)
        let availReply = await AIBridge.shared.handle([
            "action": "translator-availability",
            "sourceLanguage": "es",
            "targetLanguage": "en"
        ])
        if (availReply["status"] as? String) == "available" {
            let single = await AIBridge.shared.handle([
                "action": "translator-translate",
                "sourceLanguage": "es",
                "targetLanguage": "en",
                "text": "Hola mundo"
            ])
            guard let text = single["text"] as? String, !text.isEmpty else {
                fail("Single translation failed: \(single)")
            }
            let batch = await AIBridge.shared.handle([
                "action": "translator-batch",
                "sourceLanguage": "es",
                "targetLanguage": "en",
                "texts": ["Buenos días", "Buenas noches"]
            ])
            guard let texts = batch["texts"] as? [String], texts.count == 2, texts.allSatisfy({ !$0.isEmpty }) else {
                fail("Batch translation failed: \(batch)")
            }
            print("[4/5] Live Apple Translation passed: single='\(text)', batch=\(texts)")
        } else {
            print("[4/5] Skipped live es->en Translation (status: \(availReply["status"] ?? "unknown")).")
        }

        // 5. Live Apple Intelligence (FoundationModels) constrained JSON Word Card + zh-Hant word split
        if (caps["modelState"] as? String) == "available" {
            let cardSchema: [String: Any] = [
                "type": "object",
                "properties": [
                    "headword": ["type": "string"],
                    "inLine": ["type": "string"],
                    "reading": ["type": "string"],
                    "partOfSpeech": ["type": "string"],
                    "form": ["type": "string"],
                    "meaning": ["type": "string"]
                ],
                "required": ["headword", "inLine", "reading", "partOfSpeech", "form", "meaning"]
            ]
            let cardReply = await AIBridge.shared.handle([
                "action": "lm-prompt",
                "system": "You are a concise learner dictionary. Reply with JSON only.",
                "history": [],
                "prompt": "Subtitle line: Bonjour tout le ⟦monde⟧.\nGive headword, inLine, reading (IPA), partOfSpeech, form, and meaning in English.",
                "schema": cardSchema
            ])
            guard let cardJson = cardReply["text"] as? String,
                  let cardData = cardJson.data(using: .utf8),
                  let cardObj = try? JSONSerialization.jsonObject(with: cardData) as? [String: Any],
                  let meaning = cardObj["meaning"] as? String, !meaning.isEmpty
            else {
                fail("Live FoundationModels word card failed: \(cardReply)")
            }

            let splitSchema: [String: Any] = [
                "type": "object",
                "properties": [
                    "words": ["type": "array", "items": ["type": "string"]]
                ],
                "required": ["words"]
            ]
            let splitReply = await AIBridge.shared.handle([
                "action": "lm-prompt",
                "system": "You split one Traditional Chinese subtitle line into words. Copy the line exactly as the list of its words in order. Reply with JSON only.",
                "history": [],
                "prompt": "我們今天一起吃牛肉麵。",
                "schema": splitSchema
            ])
            guard let splitJson = splitReply["text"] as? String,
                  let splitData = splitJson.data(using: .utf8),
                  let splitObj = try? JSONSerialization.jsonObject(with: splitData) as? [String: Any],
                  let words = splitObj["words"] as? [String], !words.isEmpty
            else {
                fail("Live FoundationModels zh-Hant split failed: \(splitReply)")
            }
            print("[5/5] Live Apple Intelligence passed: card=\(cardObj["headword"] ?? "") ('\(meaning)'), split=\(words)")
        } else {
            fail("Apple Intelligence modelState is not available: \(caps["modelState"] ?? "nil")")
        }
    }
}
