// Повышение разрешения фото встроенной моделью Apple (VideoToolbox Super Resolution, macOS 26+).
// Ничего не дорисовывает по смыслу: восстанавливает резкость краёв и текстур исходного кадра.
// Сборка: swiftc -O site/tools/upscale.swift -o /tmp/upscale
// Запуск:  /tmp/upscale <input> <output.png> [scale]
import Foundation
import CoreImage
import CoreVideo
import ImageIO
import UniformTypeIdentifiers
import VideoToolbox

func fail(_ message: String) -> Never {
    FileHandle.standardError.write((message + "\n").data(using: .utf8)!)
    exit(1)
}

func makeBuffer(width: Int, height: Int, attributes: [String: Any]) -> CVPixelBuffer {
    var attrs = attributes
    attrs[kCVPixelBufferWidthKey as String] = width
    attrs[kCVPixelBufferHeightKey as String] = height
    let format = (attrs[kCVPixelBufferPixelFormatTypeKey as String] as? NSNumber)?.uint32Value
        ?? ((attrs[kCVPixelBufferPixelFormatTypeKey as String] as? [NSNumber])?.first?.uint32Value)
        ?? kCVPixelFormatType_32BGRA
    attrs[kCVPixelBufferPixelFormatTypeKey as String] = format
    var buffer: CVPixelBuffer?
    let status = CVPixelBufferCreate(nil, width, height, format, attrs as CFDictionary, &buffer)
    guard status == kCVReturnSuccess, let result = buffer else { fail("CVPixelBufferCreate failed: \(status)") }
    return result
}

@main
struct Upscale {
    static func main() async {
        let args = CommandLine.arguments
        guard args.count >= 3 else { fail("usage: upscale <input> <output.png> [scale]") }
        let input = URL(fileURLWithPath: args[1]), output = URL(fileURLWithPath: args[2])
        guard VTSuperResolutionScalerConfiguration.isSupported else { fail("Super Resolution is not supported on this Mac") }
        let supported = VTSuperResolutionScalerConfiguration.supportedScaleFactors
        let wanted = args.count > 3 ? Int(args[3]) ?? 4 : 4
        guard let scale = supported.contains(wanted) ? wanted : supported.max() else { fail("no scale factors") }

        guard let source = CGImageSourceCreateWithURL(input as CFURL, nil),
              let cg = CGImageSourceCreateImageAtIndex(source, 0, nil) else { fail("cannot read \(input.path)") }
        let width = cg.width, height = cg.height
        guard let config = VTSuperResolutionScalerConfiguration(
            frameWidth: width, frameHeight: height, scaleFactor: scale, inputType: .image,
            usePrecomputedFlow: false, qualityPrioritization: .normal,
            revision: VTSuperResolutionScalerConfiguration.defaultRevision) else { fail("configuration rejected for \(width)x\(height) x\(scale)") }
        if config.configurationModelStatus != .ready {
            FileHandle.standardError.write("downloading Apple model…\n".data(using: .utf8)!)
            do { try await config.downloadConfigurationModel() } catch { fail("model download failed: \(error)") }
        }

        let processor = VTFrameProcessor()
        do { try processor.startSession(configuration: config) } catch { fail("startSession: \(error)") }
        let ci = CIContext(options: [.workingColorSpace: CGColorSpace(name: CGColorSpace.sRGB)!])
        let src = makeBuffer(width: width, height: height, attributes: config.sourcePixelBufferAttributes)
        ci.render(CIImage(cgImage: cg), to: src)
        let dst = makeBuffer(width: width * scale, height: height * scale, attributes: config.destinationPixelBufferAttributes)
        guard let srcFrame = VTFrameProcessorFrame(buffer: src, presentationTimeStamp: .zero),
              let dstFrame = VTFrameProcessorFrame(buffer: dst, presentationTimeStamp: .zero),
              let params = VTSuperResolutionScalerParameters(sourceFrame: srcFrame, previousFrame: nil, previousOutputFrame: nil,
                                                             opticalFlow: nil, submissionMode: .random, destinationFrame: dstFrame)
        else { fail("cannot build frames") }
        do { try await processor.process(parameters: params) } catch { fail("process: \(error)") }
        processor.endSession()

        let result = CIImage(cvPixelBuffer: dst)
        guard let out = ci.createCGImage(result, from: result.extent),
              let dest = CGImageDestinationCreateWithURL(output as CFURL, UTType.png.identifier as CFString, 1, nil) else { fail("cannot encode") }
        CGImageDestinationAddImage(dest, out, nil)
        guard CGImageDestinationFinalize(dest) else { fail("cannot write \(output.path)") }
        print("\(input.lastPathComponent) \(width)x\(height) -> \(out.width)x\(out.height) (x\(scale))")
    }
}
