import Foundation

public enum LanguageNormalizer {
    private static let excludedCodes: Set<String> = ["und", "zxx", "mul", "mis"]

    public static func normalize(_ raw: String) -> String? {
        let cleaned = raw.trimmingCharacters(in: .whitespacesAndNewlines)
            .replacingOccurrences(of: "_", with: "-")
        guard !cleaned.isEmpty else { return nil }

        let components = Locale.Components(identifier: cleaned)
        guard let lang = components.languageComponents.languageCode?.identifier.lowercased(),
              !excludedCodes.contains(lang)
        else {
            return nil
        }

        if lang == "zh" {
            if let script = components.languageComponents.script?.identifier {
                return script.caseInsensitiveCompare("Hant") == .orderedSame ? "zh-Hant" : nil
            }
            if let region = components.languageComponents.region?.identifier.uppercased() {
                if ["TW", "HK", "MO"].contains(region) {
                    return "zh-Hant"
                }
                if ["CN", "SG"].contains(region) {
                    return nil
                }
            }
            // Bare "zh" maximizes to Simplified Chinese (Hans), which JIBO excludes.
            return nil
        }

        if lang == "nb" || lang == "nn" {
            return "no"
        }

        return lang
    }

    public static func normalizeList<S: Sequence>(_ items: S) -> [String] where S.Element == String {
        var seen = Set<String>()
        for item in items {
            if let norm = normalize(item) {
                seen.insert(norm)
            }
        }
        return seen.sorted()
    }

    public static func appleLanguage(for code: String) -> Locale.Language {
        switch code {
        case "zh-Hant":
            return Locale.Language(identifier: "zh-TW")
        case "no":
            return Locale.Language(identifier: "nb")
        default:
            return Locale.Language(identifier: code)
        }
    }
}
