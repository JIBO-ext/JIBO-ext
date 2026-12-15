import Foundation
import SafariServices
import os.log

#if os(macOS)
import AppKit
#endif

@available(macOS 26.0, iOS 26.0, *)
@objc(SafariWebExtensionHandler)
public final class SafariWebExtensionHandler: NSObject, NSExtensionRequestHandling {
    private let logger = Logger(subsystem: "app.jibo.safari.extension", category: "NativeBridge")

    public func beginRequest(with context: NSExtensionContext) {
        let request = context.inputItems.first as? NSExtensionItem
        let message = request?.userInfo?[SFExtensionMessageKey] as? [String: Any] ?? [:]

        if let action = message["action"] as? String, action == "translator-download" {
            let source = (message["sourceLanguage"] as? String) ?? ""
            let target = (message["targetLanguage"] as? String) ?? ""
            var components = URLComponents()
            components.scheme = "jibo"
            components.host = "download-pack"
            components.queryItems = [
                URLQueryItem(name: "source", value: source),
                URLQueryItem(name: "target", value: target)
            ]
            if let url = components.url {
                #if os(macOS)
                NSWorkspace.shared.open(url)
                #else
                context.open(url, completionHandler: nil)
                #endif
            }
            let item = NSExtensionItem()
            item.userInfo = [SFExtensionMessageKey: ["ok": true, "status": "downloading"]]
            context.completeRequest(returningItems: [item], completionHandler: nil)
            return
        }

        let logger = self.logger
        nonisolated(unsafe) let payload = message
        nonisolated(unsafe) let extensionContext = context
        Task {
            let reply = await AIBridge.shared.handle(payload)
            if let err = reply["error"] as? String {
                logger.error("Bridge action failed: \(err, privacy: .public)")
            }
            let item = NSExtensionItem()
            item.userInfo = [SFExtensionMessageKey: reply]
            extensionContext.completeRequest(returningItems: [item], completionHandler: nil)
        }
    }
}
