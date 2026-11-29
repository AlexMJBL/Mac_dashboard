import AppKit
import CoreGraphics
import Foundation

guard CommandLine.arguments.count > 1 else {
  fputs("Usage: make-icon <output-icns-path>\n", stderr)
  exit(1)
}

let outputIcnsPath = CommandLine.arguments[1]

func renderIconPng(size: Int) -> Data? {
  let scale = CGFloat(size) / 1024.0
  let colorSpace = CGColorSpaceCreateDeviceRGB()
  guard let ctx = CGContext(
    data: nil,
    width: size,
    height: size,
    bitsPerComponent: 8,
    bytesPerRow: 0,
    space: colorSpace,
    bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
  ) else {
    return nil
  }

  ctx.setAllowsAntialiasing(true)
  ctx.setShouldAntialias(true)
  ctx.interpolationQuality = .high
  ctx.scaleBy(x: scale, y: scale)

  // Outer macOS squircle (824x824 centered inside 1024x1024)
  let cardRect = CGRect(x: 100, y: 100, width: 824, height: 824)
  let cardPath = CGPath(roundedRect: cardRect, cornerWidth: 185, cornerHeight: 185, transform: nil)

  ctx.saveGState()
  ctx.setShadow(
    offset: CGSize(width: 0, height: -18 * scale),
    blur: 36 * scale,
    color: CGColor(red: 0.08, green: 0.13, blue: 0.20, alpha: 0.22)
  )
  ctx.setFillColor(CGColor(red: 1, green: 1, blue: 1, alpha: 1))
  ctx.addPath(cardPath)
  ctx.fillPath()
  ctx.restoreGState()

  ctx.saveGState()
  ctx.addPath(cardPath)
  ctx.clip()
  let bgColors = [
    CGColor(red: 0.97, green: 0.98, blue: 1.00, alpha: 1.0),
    CGColor(red: 0.89, green: 0.94, blue: 0.99, alpha: 1.0)
  ] as CFArray
  if let gradient = CGGradient(colorsSpace: colorSpace, colors: bgColors, locations: [0.0, 1.0]) {
    ctx.drawLinearGradient(
      gradient,
      start: CGPoint(x: 512, y: 924),
      end: CGPoint(x: 512, y: 100),
      options: []
    )
  }
  ctx.restoreGState()

  ctx.saveGState()
  ctx.addPath(cardPath)
  ctx.setStrokeColor(CGColor(red: 0.78, green: 0.85, blue: 0.93, alpha: 1.0))
  ctx.setLineWidth(6)
  ctx.strokePath()
  ctx.restoreGState()

  // Center circular badge (#0A66E6)
  let center = CGPoint(x: 512, y: 535)
  let badgeRadius: CGFloat = 240
  let badgeRect = CGRect(
    x: center.x - badgeRadius,
    y: center.y - badgeRadius,
    width: badgeRadius * 2,
    height: badgeRadius * 2
  )
  ctx.saveGState()
  ctx.setShadow(
    offset: CGSize(width: 0, height: -12 * scale),
    blur: 28 * scale,
    color: CGColor(red: 0.04, green: 0.40, blue: 0.90, alpha: 0.28)
  )
  let circleColors = [
    CGColor(red: 0.11, green: 0.49, blue: 0.96, alpha: 1.0),
    CGColor(red: 0.04, green: 0.36, blue: 0.84, alpha: 1.0)
  ] as CFArray
  ctx.addEllipse(in: badgeRect)
  ctx.clip()
  if let circleGrad = CGGradient(colorsSpace: colorSpace, colors: circleColors, locations: [0.0, 1.0]) {
    ctx.drawLinearGradient(
      circleGrad,
      start: CGPoint(x: 512, y: center.y + badgeRadius),
      end: CGPoint(x: 512, y: center.y - badgeRadius),
      options: []
    )
  }
  ctx.restoreGState()

  // White health arc + checkmark
  ctx.saveGState()
  ctx.setStrokeColor(CGColor(red: 1, green: 1, blue: 1, alpha: 0.28))
  ctx.setLineWidth(26)
  ctx.setLineCap(.round)
  ctx.addArc(center: center, radius: 170, startAngle: .pi * 0.2, endAngle: .pi * 1.8, clockwise: false)
  ctx.strokePath()

  ctx.setStrokeColor(CGColor(red: 1, green: 1, blue: 1, alpha: 1.0))
  ctx.setLineWidth(38)
  ctx.setLineCap(.round)
  ctx.setLineJoin(.round)
  ctx.move(to: CGPoint(x: 418, y: 528))
  ctx.addLine(to: CGPoint(x: 486, y: 460))
  ctx.addLine(to: CGPoint(x: 616, y: 600))
  ctx.strokePath()
  ctx.restoreGState()

  // Green health pill at bottom
  let pillRect = CGRect(x: 382, y: 182, width: 260, height: 54)
  let pillPath = CGPath(roundedRect: pillRect, cornerWidth: 27, cornerHeight: 27, transform: nil)
  ctx.saveGState()
  ctx.addPath(pillPath)
  ctx.setFillColor(CGColor(red: 0.86, green: 0.99, blue: 0.91, alpha: 1.0))
  ctx.fillPath()
  ctx.addEllipse(in: CGRect(x: 416, y: 197, width: 24, height: 24))
  ctx.setFillColor(CGColor(red: 0.08, green: 0.50, blue: 0.24, alpha: 1.0))
  ctx.fillPath()

  let lineRect = CGRect(x: 458, y: 202, width: 150, height: 14)
  let linePath = CGPath(roundedRect: lineRect, cornerWidth: 7, cornerHeight: 7, transform: nil)
  ctx.addPath(linePath)
  ctx.setFillColor(CGColor(red: 0.08, green: 0.50, blue: 0.24, alpha: 0.80))
  ctx.fillPath()
  ctx.restoreGState()

  guard let cgImage = ctx.makeImage() else { return nil }
  let rep = NSBitmapImageRep(cgImage: cgImage)
  return rep.representation(using: .png, properties: [:])
}

func appendUInt32BE(_ value: UInt32, to data: inout Data) {
  var be = value.bigEndian
  withUnsafeBytes(of: &be) { data.append(contentsOf: $0) }
}

let slots: [(type: String, pixels: Int)] = [
  ("icp4", 16),
  ("ic11", 32),
  ("icp5", 32),
  ("ic12", 64),
  ("ic07", 128),
  ("ic13", 256),
  ("ic08", 256),
  ("ic14", 512),
  ("ic09", 512),
  ("ic10", 1024)
]

var chunks = Data()
var renderedCache: [Int: Data] = [:]

for slot in slots {
  let pngData: Data
  if let cached = renderedCache[slot.pixels] {
    pngData = cached
  } else {
    guard let generated = renderIconPng(size: slot.pixels) else {
      fputs("Failed to render \(slot.pixels)px icon\n", stderr)
      exit(1)
    }
    renderedCache[slot.pixels] = generated
    pngData = generated
  }

  chunks.append(contentsOf: slot.type.utf8)
  appendUInt32BE(UInt32(8 + pngData.count), to: &chunks)
  chunks.append(pngData)
}

var icns = Data()
icns.append(contentsOf: "icns".utf8)
appendUInt32BE(UInt32(8 + chunks.count), to: &icns)
icns.append(chunks)

try icns.write(to: URL(fileURLWithPath: outputIcnsPath))
