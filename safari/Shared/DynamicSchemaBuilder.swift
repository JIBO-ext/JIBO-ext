import Foundation
import FoundationModels

@available(macOS 26.0, iOS 26.0, *)
public enum DynamicSchemaBuilder {
    public static func buildSchema(from jsonSchema: [String: Any]) throws -> GenerationSchema {
        var counter = 0
        func nextName(_ base: String) -> String {
            counter += 1
            return "\(base)_\(counter)"
        }

        func convert(_ node: [String: Any], nameHint: String) -> DynamicGenerationSchema {
            let type = (node["type"] as? String) ?? "object"
            switch type {
            case "string":
                if let choices = node["enum"] as? [String], !choices.isEmpty {
                    return DynamicGenerationSchema(name: nextName(nameHint), anyOf: choices)
                }
                return DynamicGenerationSchema(type: String.self)
            case "boolean":
                return DynamicGenerationSchema(type: Bool.self)
            case "integer":
                return DynamicGenerationSchema(type: Int.self)
            case "number":
                return DynamicGenerationSchema(type: Double.self)
            case "array":
                let itemDict = (node["items"] as? [String: Any]) ?? ["type": "string"]
                let itemSchema = convert(itemDict, nameHint: "\(nameHint)_item")
                let minItems = node["minItems"] as? Int
                let maxItems = node["maxItems"] as? Int
                return DynamicGenerationSchema(
                    arrayOf: itemSchema,
                    minimumElements: minItems,
                    maximumElements: maxItems
                )
            default:
                let propsDict = (node["properties"] as? [String: [String: Any]]) ?? [:]
                let required = Set((node["required"] as? [String]) ?? [])
                let properties = propsDict.keys.sorted().map { key in
                    let propNode = propsDict[key] ?? ["type": "string"]
                    let schema = convert(propNode, nameHint: "\(nameHint)_\(key)")
                    return DynamicGenerationSchema.Property(
                        name: key,
                        description: propNode["description"] as? String,
                        schema: schema,
                        isOptional: !required.contains(key)
                    )
                }
                return DynamicGenerationSchema(
                    name: nextName(nameHint),
                    description: node["description"] as? String,
                    properties: properties
                )
            }
        }

        let root = convert(jsonSchema, nameHint: "Response")
        return try GenerationSchema(root: root, dependencies: [])
    }
}
