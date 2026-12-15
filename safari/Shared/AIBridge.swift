import Foundation
import FoundationModels
import Translation

#if os(macOS)
import AppKit
#elseif os(iOS)
import UIKit
#endif

@available(macOS 26.0, iOS 26.0, *)
public actor AIBridge {
    public static let shared = AIBridge()

    private struct SessionBox: @unchecked Sendable {
        let session: TranslationSession
    }

    private var translationSessions: [String: SessionBox] = [:]

    private init() {}

    private nonisolated func supportedTranslationLanguageIDs() async -> [String] {
        let availability = LanguageAvailability()
        return await availability.supportedLanguages.map { $0.minimalIdentifier }
    }

    private nonisolated func translationStatus(
        from source: Locale.Language,
        to target: Locale.Language
    ) async -> LanguageAvailability.Status {
        let availability = LanguageAvailability()
        return await availability.status(from: source, to: target)
    }

    public func handle(_ message: [String: Any]) async -> [String: any Sendable] {
        guard let action = message["action"] as? String else {
            return ["error": "Missing action."]
        }

        switch action {
        case "capabilities":
            return await handleCapabilities()
        case "translator-availability":
            return await handleTranslatorAvailability(message)
        case "translator-availability-many":
            return await handleTranslatorAvailabilityMany(message)
        case "translator-prepare":
            return await handleTranslatorPrepare(message)
        case "translator-translate":
            return await handleTranslatorTranslate(message)
        case "translator-batch":
            return await handleTranslatorBatch(message)
        case "lm-availability":
            return handleLanguageModelAvailability(message)
        case "lm-prompt":
            return await handleLanguageModelPrompt(message)
        case "local-fonts":
            return handleLocalFonts()
        default:
            return ["error": "Unsupported action: \(action)"]
        }
    }

    private func handleCapabilities() async -> [String: any Sendable] {
        let transRaw = await supportedTranslationLanguageIDs()
        let translatorLanguages = LanguageNormalizer.normalizeList(transRaw)

        let model = SystemLanguageModel.default
        let modelRaw = model.supportedLanguages.map { $0.minimalIdentifier }
        let modelLanguages = LanguageNormalizer.normalizeList(modelRaw)

        return [
            "translatorLanguages": translatorLanguages,
            "modelLanguages": modelLanguages,
            "modelState": mapModelAvailability(model.availability)
        ]
    }

    private func mapTranslationStatus(_ status: LanguageAvailability.Status) -> String {
        switch status {
        case .installed:
            return "available"
        case .supported:
            return "downloadable"
        case .unsupported:
            return "unavailable"
        @unknown default:
            return "unavailable"
        }
    }

    private func mapModelAvailability(_ state: SystemLanguageModel.Availability) -> String {
        switch state {
        case .available:
            return "available"
        case .unavailable(let reason):
            switch reason {
            case .modelNotReady:
                return "downloadable"
            case .deviceNotEligible, .appleIntelligenceNotEnabled:
                return "unavailable"
            @unknown default:
                return "unavailable"
            }
        }
    }

    private func pairKey(_ source: String, _ target: String) -> String {
        "\(source)>\(target)"
    }

    private func handleTranslatorAvailability(_ message: [String: Any]) async -> [String: any Sendable] {
        guard let source = message["sourceLanguage"] as? String,
              let target = message["targetLanguage"] as? String,
              !source.isEmpty, !target.isEmpty, source != target
        else {
            return ["status": "unavailable"]
        }
        let status = await translationStatus(
            from: LanguageNormalizer.appleLanguage(for: source),
            to: LanguageNormalizer.appleLanguage(for: target)
        )
        return ["status": mapTranslationStatus(status)]
    }

    private func handleTranslatorAvailabilityMany(_ message: [String: Any]) async -> [String: any Sendable] {
        guard let source = message["sourceLanguage"] as? String,
              let targets = message["targets"] as? [String],
              !source.isEmpty
        else {
            return ["results": [String: String]()]
        }
        let srcLang = LanguageNormalizer.appleLanguage(for: source)
        var results: [String: String] = [:]
        for target in targets {
            if target.isEmpty || target == source {
                results[target] = "unavailable"
                continue
            }
            let status = await translationStatus(
                from: srcLang,
                to: LanguageNormalizer.appleLanguage(for: target)
            )
            results[target] = mapTranslationStatus(status)
        }
        return ["results": results]
    }

    private func handleTranslatorPrepare(_ message: [String: Any]) async -> [String: any Sendable] {
        await handleTranslatorAvailability(message)
    }

    private func installedSession(source: String, target: String) async throws -> SessionBox {
        let key = pairKey(source, target)
        if let existing = translationSessions[key] {
            return existing
        }
        let srcLang = LanguageNormalizer.appleLanguage(for: source)
        let dstLang = LanguageNormalizer.appleLanguage(for: target)
        let status = await translationStatus(from: srcLang, to: dstLang)
        guard status == .installed else {
            throw BridgeError.notInstalled
        }
        let box = SessionBox(session: TranslationSession(installedSource: srcLang, target: dstLang))
        translationSessions[key] = box
        return box
    }

    private func handleTranslatorTranslate(_ message: [String: Any]) async -> [String: any Sendable] {
        guard let source = message["sourceLanguage"] as? String,
              let target = message["targetLanguage"] as? String,
              let text = message["text"] as? String
        else {
            return ["error": "Invalid translation request."]
        }
        if text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            return ["text": ""]
        }
        do {
            let box = try await installedSession(source: source, target: target)
            let response = try await box.session.translate(text)
            return ["text": response.targetText]
        } catch BridgeError.notInstalled {
            return ["error": "Language pack is not installed yet.", "code": "not_installed"]
        } catch {
            translationSessions.removeValue(forKey: pairKey(source, target))
            return ["error": error.localizedDescription]
        }
    }

    private func handleTranslatorBatch(_ message: [String: Any]) async -> [String: any Sendable] {
        guard let source = message["sourceLanguage"] as? String,
              let target = message["targetLanguage"] as? String,
              let texts = message["texts"] as? [String]
        else {
            return ["error": "Invalid batch translation request."]
        }
        if texts.isEmpty {
            return ["texts": [String]()]
        }
        do {
            let box = try await installedSession(source: source, target: target)
            let requests = texts.enumerated().map { index, item in
                TranslationSession.Request(sourceText: item, clientIdentifier: String(index))
            }
            let responses = try await box.session.translations(from: requests)
            var ordered = Array(repeating: "", count: texts.count)
            for (fallbackIndex, response) in responses.enumerated() {
                if let cid = response.clientIdentifier, let idx = Int(cid), idx >= 0, idx < texts.count {
                    ordered[idx] = response.targetText
                } else if fallbackIndex < texts.count {
                    ordered[fallbackIndex] = response.targetText
                }
            }
            return ["texts": ordered]
        } catch BridgeError.notInstalled {
            return ["error": "Language pack is not installed yet.", "code": "not_installed"]
        } catch {
            translationSessions.removeValue(forKey: pairKey(source, target))
            return ["error": error.localizedDescription]
        }
    }

    private func handleLanguageModelAvailability(_ message: [String: Any]) -> [String: any Sendable] {
        let model = SystemLanguageModel.default
        let state = mapModelAvailability(model.availability)
        guard state == "available" else {
            return ["status": state]
        }
        let supported = Set(LanguageNormalizer.normalizeList(model.supportedLanguages.map { $0.minimalIdentifier }))
        let requested = (message["languages"] as? [String]) ?? []
        for raw in requested {
            guard let norm = LanguageNormalizer.normalize(raw), supported.contains(norm) else {
                return ["status": "unavailable"]
            }
        }
        return ["status": "available"]
    }

    private func handleLanguageModelPrompt(_ message: [String: Any]) async -> [String: any Sendable] {
        let system = (message["system"] as? String) ?? ""
        let prompt = (message["prompt"] as? String) ?? ""
        let history = (message["history"] as? [[String: Any]]) ?? []
        let rawSchema = message["schema"] as? [String: Any]

        let model = SystemLanguageModel(
            useCase: .general,
            guardrails: .permissiveContentTransformations
        )
        guard model.isAvailable else {
            return ["error": "Apple Intelligence is not available on this device."]
        }

        let session = system.isEmpty
            ? LanguageModelSession(model: model)
            : LanguageModelSession(model: model, instructions: system)

        var composedPrompt = ""
        if !history.isEmpty {
            let formattedTurns = history.compactMap { entry -> String? in
                guard let role = entry["role"] as? String,
                      let content = entry["content"] as? String,
                      !content.isEmpty
                else {
                    return nil
                }
                let label = role == "assistant" ? "Assistant" : "User"
                return "\(label): \(content)"
            }
            if !formattedTurns.isEmpty {
                composedPrompt = formattedTurns.joined(separator: "\n") + "\nUser: " + prompt
            }
        }
        if composedPrompt.isEmpty {
            composedPrompt = prompt
        }

        do {
            if let rawSchema {
                let schema = try DynamicSchemaBuilder.buildSchema(from: rawSchema)
                let response = try await session.respond(to: composedPrompt, schema: schema)
                return ["text": response.rawContent.jsonString]
            } else {
                let response = try await session.respond(to: composedPrompt)
                return ["text": response.content]
            }
        } catch {
            return ["error": error.localizedDescription]
        }
    }

    private func handleLocalFonts() -> [String: any Sendable] {
        #if os(macOS)
        let families = NSFontManager.shared.availableFontFamilies.sorted()
        return ["families": families]
        #elseif os(iOS)
        let families = UIFont.familyNames.sorted()
        return ["families": families]
        #else
        return ["families": [String]()]
        #endif
    }

    private enum BridgeError: Error {
        case notInstalled
    }
}
