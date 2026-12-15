import SwiftUI
import SafariServices
import FoundationModels
import Translation
import _Translation_SwiftUI

#if os(macOS)
import AppKit
#endif

@available(macOS 26.0, iOS 26.0, *)
@main
struct JIBOApp: App {
    @StateObject private var model = CompanionViewModel()

    var body: some Scene {
        WindowGroup {
            ContentView(model: model)
                .onOpenURL { url in
                    model.handleOpenURL(url)
                }
        }
        #if os(macOS)
        .defaultSize(width: 540, height: 640)
        #endif
    }
}

@available(macOS 26.0, iOS 26.0, *)
@MainActor
final class CompanionViewModel: ObservableObject {
    @Published var extensionEnabled: Bool?
    @Published var modelStatusText: String = "Checking…"
    @Published var modelLanguages: [String] = []
    @Published var translationLanguages: [String] = []
    private static let sourceCodeKey = "pack.sourceCode"
    private static let targetCodeKey = "pack.targetCode"

    @Published var sourceCode: String {
        didSet { UserDefaults.standard.set(sourceCode, forKey: Self.sourceCodeKey) }
    }
    @Published var targetCode: String {
        didSet { UserDefaults.standard.set(targetCode, forKey: Self.targetCodeKey) }
    }
    @Published var packStatusText: String = ""
    @Published var translationConfig: TranslationSession.Configuration?

    private let extensionBundleID = "app.jibo.safari.extension"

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

    init() {
        self.sourceCode = UserDefaults.standard.string(forKey: Self.sourceCodeKey) ?? "es"
        self.targetCode = UserDefaults.standard.string(forKey: Self.targetCodeKey) ?? "en"
    }

    func refresh() async {
        #if os(macOS)
        let state = try? await SFSafariExtensionManager.stateOfSafariExtension(withIdentifier: extensionBundleID)
        extensionEnabled = state?.isEnabled
        #endif

        let ai = SystemLanguageModel.default
        switch ai.availability {
        case .available:
            modelStatusText = "Ready (on-device)"
        case .unavailable(let reason):
            switch reason {
            case .modelNotReady:
                modelStatusText = "Downloading / preparing model…"
            case .appleIntelligenceNotEnabled:
                modelStatusText = "Turn on Apple Intelligence in System Settings"
            case .deviceNotEligible:
                modelStatusText = "Device not eligible for Apple Intelligence"
            @unknown default:
                modelStatusText = "Unavailable"
            }
        }
        modelLanguages = LanguageNormalizer.normalizeList(ai.supportedLanguages.map { $0.minimalIdentifier })
        let transRaw = await supportedTranslationLanguageIDs()
        translationLanguages = LanguageNormalizer.normalizeList(transRaw)
        if !translationLanguages.isEmpty {
            if !translationLanguages.contains(sourceCode) {
                sourceCode = translationLanguages.first ?? "es"
            }
            if !translationLanguages.contains(targetCode) || targetCode == sourceCode {
                targetCode = translationLanguages.first(where: { $0 != sourceCode }) ?? "en"
            }
        }
        await checkSelectedPair()
    }

    func checkSelectedPair() async {
        guard !sourceCode.isEmpty, !targetCode.isEmpty, sourceCode != targetCode else {
            packStatusText = "Pick two different languages."
            return
        }
        let status = await translationStatus(
            from: LanguageNormalizer.appleLanguage(for: sourceCode),
            to: LanguageNormalizer.appleLanguage(for: targetCode)
        )
        switch status {
        case .installed:
            packStatusText = "Installed and ready for offline use."
        case .supported:
            packStatusText = "Available to download."
        case .unsupported:
            packStatusText = "This language pair is not supported on this device."
        @unknown default:
            packStatusText = "Unavailable."
        }
    }

    func triggerPackDownload() {
        let src = LanguageNormalizer.appleLanguage(for: sourceCode)
        let dst = LanguageNormalizer.appleLanguage(for: targetCode)
        packStatusText = "Requesting Apple Translation download…"
        if translationConfig == nil {
            translationConfig = TranslationSession.Configuration(source: src, target: dst)
        } else {
            translationConfig?.source = src
            translationConfig?.target = dst
            translationConfig?.invalidate()
        }
    }

    func handleOpenURL(_ url: URL) {
        guard url.scheme?.lowercased() == "jibo",
              url.host?.lowercased() == "download-pack",
              let items = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems
        else { return }
        if let src = items.first(where: { $0.name == "source" })?.value,
           let normSrc = LanguageNormalizer.normalize(src) {
            sourceCode = normSrc
        }
        if let dst = items.first(where: { $0.name == "target" })?.value,
           let normDst = LanguageNormalizer.normalize(dst) {
            targetCode = normDst
        }
        triggerPackDownload()
    }

    func openSafariSettings() {
        #if os(macOS)
        SFSafariApplication.showPreferencesForExtension(withIdentifier: extensionBundleID) { _ in }
        #endif
    }
}

@available(macOS 26.0, iOS 26.0, *)
struct ContentView: View {
    @ObservedObject var model: CompanionViewModel

    private let bg = Color(red: 0.082, green: 0.114, blue: 0.098)
    private let card = Color(red: 0.110, green: 0.149, blue: 0.125)
    private let accent = Color(red: 0.753, green: 0.937, blue: 0.686)

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                HStack(spacing: 14) {
                    RoundedRectangle(cornerRadius: 12)
                        .fill(accent)
                        .frame(width: 44, height: 44)
                        .overlay {
                            VStack(spacing: 4) {
                                Capsule().fill(Color(red: 0.09, green: 0.20, blue: 0.12)).frame(width: 26, height: 5)
                                Capsule().fill(Color(red: 0.09, green: 0.20, blue: 0.12)).frame(width: 16, height: 5)
                            }
                        }
                    VStack(alignment: .leading, spacing: 2) {
                        HStack(alignment: .firstTextBaseline, spacing: 8) {
                            Text("JIBO for Safari")
                                .font(.title2.bold())
                                .foregroundStyle(.white)
                            Text("v\(appVersion)")
                                .font(.caption.weight(.medium))
                                .foregroundStyle(Color.white.opacity(0.68))
                                .padding(.horizontal, 7)
                                .padding(.vertical, 2)
                                .background(Color.white.opacity(0.10), in: Capsule())
                        }
                        Text("Bilingual subtitles, Apple Translation & Apple Intelligence")
                            .font(.subheadline)
                            .foregroundStyle(Color.white.opacity(0.72))
                    }
                }

                VStack(alignment: .leading, spacing: 10) {
                    Text("1. Safari Extension")
                        .font(.headline)
                        .foregroundStyle(accent)
                    #if os(macOS)
                    HStack {
                        Text(model.extensionEnabled == true ? "Enabled in Safari" : "Not enabled yet")
                            .foregroundStyle(.white)
                        Spacer()
                        Button("Open Safari Settings…") {
                            model.openSafariSettings()
                        }
                        .buttonStyle(.borderedProminent)
                        .tint(accent)
                        .foregroundStyle(Color.black)
                    }
                    Text("For ad-hoc source builds, enable Safari → Settings → Developer → Allow unsigned extensions.")
                        .font(.caption)
                        .foregroundStyle(Color.white.opacity(0.68))
                    #else
                    Text("Open iPad Settings → Apps → Safari → Extensions → JIBO, turn it on, and allow access on Netflix, YouTube, Prime Video, Disney+, and HBO Max.")
                        .font(.subheadline)
                        .foregroundStyle(Color.white.opacity(0.82))
                    #endif
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(16)
                .background(card, in: RoundedRectangle(cornerRadius: 14))

                VStack(alignment: .leading, spacing: 10) {
                    Text("2. Apple Intelligence Word Cards")
                        .font(.headline)
                        .foregroundStyle(accent)
                    Text("Status: \(model.modelStatusText)")
                        .foregroundStyle(.white)
                    if !model.modelLanguages.isEmpty {
                        Text("Supported languages (\(model.modelLanguages.count)): \(model.modelLanguages.joined(separator: ", "))")
                            .font(.caption)
                            .foregroundStyle(Color.white.opacity(0.72))
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(16)
                .background(card, in: RoundedRectangle(cornerRadius: 14))

                VStack(alignment: .leading, spacing: 12) {
                    Text("3. On-Device Translation Packs")
                        .font(.headline)
                        .foregroundStyle(accent)
                    Text("Installed language packs run silently inside Safari. Download any missing pair here.")
                        .font(.caption)
                        .foregroundStyle(Color.white.opacity(0.72))

                    HStack(spacing: 12) {
                        Picker("From", selection: $model.sourceCode) {
                            ForEach(model.translationLanguages, id: \.self) { code in
                                Text(displayName(code)).tag(code)
                            }
                        }
                        Picker("To", selection: $model.targetCode) {
                            ForEach(model.translationLanguages, id: \.self) { code in
                                Text(displayName(code)).tag(code)
                            }
                        }
                    }
                    .onChange(of: model.sourceCode) { _, _ in
                        Task { await model.checkSelectedPair() }
                    }
                    .onChange(of: model.targetCode) { _, _ in
                        Task { await model.checkSelectedPair() }
                    }

                    HStack {
                        Text(model.packStatusText)
                            .font(.caption)
                            .foregroundStyle(Color.white.opacity(0.85))
                        Spacer()
                        Button("Download / Verify") {
                            model.triggerPackDownload()
                        }
                        .buttonStyle(.borderedProminent)
                        .tint(accent)
                        .foregroundStyle(Color.black)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(16)
                .background(card, in: RoundedRectangle(cornerRadius: 14))
            }
            .padding(20)
        }
        .background(bg.ignoresSafeArea())
        .preferredColorScheme(.dark)
        .task {
            await model.refresh()
        }
        .translationTask(model.translationConfig) { session in
            nonisolated(unsafe) let translationSession = session
            do {
                try await translationSession.prepareTranslation()
                await MainActor.run {
                    model.packStatusText = "Installed and ready for offline use."
                }
            } catch {
                await MainActor.run {
                    model.packStatusText = "Download cancelled or failed: \(error.localizedDescription)"
                }
            }
        }
    }

    private var appVersion: String {
        (Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String) ?? "1.0.0"
    }

    private func displayName(_ code: String) -> String {
        if code == "zh-Hant" { return "Traditional Chinese (zh-Hant)" }
        return Locale.current.localizedString(forLanguageCode: code) ?? code
    }
}
