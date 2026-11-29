import Cocoa
import WebKit
import Darwin

final class AppDelegate: NSObject, NSApplicationDelegate, WKNavigationDelegate {
  private var window: NSWindow!
  private var webView: WKWebView!
  private var serverProcess: Process?
  private var activePort: Int = 4321

  func applicationDidFinishLaunching(_ notification: Notification) {
    setupMainMenu()
    setupWindow()
    startLocalBackendAndLoad()
  }

  func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool {
    return true
  }

  func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
    if !flag {
      window.makeKeyAndOrderFront(nil)
    }
    return true
  }

  func applicationWillTerminate(_ notification: Notification) {
    stopBackendProcess()
  }

  // MARK: - UI Setup

  private func setupMainMenu() {
    let mainMenu = NSMenu()

    // Application Menu
    let appMenuItem = NSMenuItem()
    mainMenu.addItem(appMenuItem)
    let appMenu = NSMenu()
    appMenuItem.submenu = appMenu

    appMenu.addItem(
      withTitle: "À propos de Santé de mon Mac",
      action: #selector(NSApplication.orderFrontStandardAboutPanel(_:)),
      keyEquivalent: ""
    )
    appMenu.addItem(NSMenuItem.separator())
    appMenu.addItem(
      withTitle: "Actualiser l’affichage",
      action: #selector(reloadDashboard),
      keyEquivalent: "r"
    )
    appMenu.addItem(NSMenuItem.separator())
    appMenu.addItem(
      withTitle: "Masquer Santé de mon Mac",
      action: #selector(NSApplication.hide(_:)),
      keyEquivalent: "h"
    )
    appMenu.addItem(
      withTitle: "Quitter Santé de mon Mac",
      action: #selector(NSApplication.terminate(_:)),
      keyEquivalent: "q"
    )

    // Edit Menu (enables Cmd+C / Cmd+V / Cmd+A inside inputs)
    let editMenuItem = NSMenuItem()
    mainMenu.addItem(editMenuItem)
    let editMenu = NSMenu(title: "Édition")
    editMenuItem.submenu = editMenu
    editMenu.addItem(withTitle: "Copier", action: #selector(NSText.copy(_:)), keyEquivalent: "c")
    editMenu.addItem(withTitle: "Coller", action: #selector(NSText.paste(_:)), keyEquivalent: "v")
    editMenu.addItem(withTitle: "Tout sélectionner", action: #selector(NSText.selectAll(_:)), keyEquivalent: "a")

    // Window Menu
    let windowMenuItem = NSMenuItem()
    mainMenu.addItem(windowMenuItem)
    let windowMenu = NSMenu(title: "Fenêtre")
    windowMenuItem.submenu = windowMenu
    windowMenu.addItem(withTitle: "Placer dans le Dock", action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m")
    windowMenu.addItem(withTitle: "Fermer la fenêtre", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")

    NSApp.mainMenu = mainMenu
  }

  private func setupWindow() {
    let contentRect = NSRect(x: 0, y: 0, width: 1080, height: 780)
    window = NSWindow(
      contentRect: contentRect,
      styleMask: [.titled, .closable, .miniaturizable, .resizable],
      backing: .buffered,
      defer: false
    )
    window.title = "Santé de mon Mac"
    window.minSize = NSSize(width: 720, height: 560)
    window.backgroundColor = NSColor(calibratedRed: 0.933, green: 0.949, blue: 0.965, alpha: 1.0)
    window.center()

    let config = WKWebViewConfiguration()
    webView = WKWebView(frame: contentRect, configuration: config)
    webView.navigationDelegate = self
    webView.setValue(false, forKey: "drawsBackground")

    window.contentView = webView
    webView.loadHTMLString(Self.loadingHtml, baseURL: nil)

    window.makeKeyAndOrderFront(nil)
    NSApp.activate(ignoringOtherApps: true)
  }

  @objc private func reloadDashboard() {
    if let url = URL(string: "http://127.0.0.1:\(activePort)/") {
      webView.load(URLRequest(url: url))
    }
  }

  // Open external links (such as nodejs.org fallback) in default browser
  func webView(
    _ webView: WKWebView,
    decidePolicyFor navigationAction: WKNavigationAction,
    decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
  ) {
    if let url = navigationAction.request.url,
       let host = url.host,
       host != "127.0.0.1" && host != "localhost" {
      NSWorkspace.shared.open(url)
      decisionHandler(.cancel)
      return
    }
    decisionHandler(.allow)
  }

  // MARK: - Backend Process Management

  private func startLocalBackendAndLoad() {
    guard let appDir = locateEmbeddedAppDirectory() else {
      webView.loadHTMLString(
        Self.errorHtml(
          title: "Fichiers internes introuvables",
          detail: "Le dossier interne de l’application semble incomplet. Relancez ./build-app.sh pour recréer l’application."
        ),
        baseURL: nil
      )
      return
    }

    guard let nodePath = resolveNodeBinary() else {
      webView.loadHTMLString(
        Self.errorHtml(
          title: "Un petit composant (Node.js) manque sur ce Mac",
          detail: "Pour fonctionner, Santé de mon Mac a besoin de Node.js (gratuit, installation en 1 minute). Cliquez sur le bouton ci-dessous, installez-le, puis rouvrez l’application.",
          showNodeDownload: true
        ),
        baseURL: nil
      )
      return
    }

    activePort = findFreeLocalPort()

    let proc = Process()
    proc.executableURL = URL(fileURLWithPath: nodePath)
    proc.arguments = ["server/index.js"]
    proc.currentDirectoryURL = URL(fileURLWithPath: appDir)

    var env = ProcessInfo.processInfo.environment
    let nodeBinDir = (nodePath as NSString).deletingLastPathComponent
    env["PATH"] = "\(nodeBinDir):/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
    env["PORT"] = String(activePort)
    env["NODE_ENV"] = "production"
    proc.environment = env

    proc.standardOutput = FileHandle.nullDevice
    proc.standardError = FileHandle.nullDevice

    do {
      try proc.run()
      self.serverProcess = proc
      waitForBackendReady(attempt: 0)
    } catch {
      webView.loadHTMLString(
        Self.errorHtml(
          title: "Impossible de démarrer l’analyse locale",
          detail: error.localizedDescription
        ),
        baseURL: nil
      )
    }
  }

  private func waitForBackendReady(attempt: Int) {
    guard let probeUrl = URL(string: "http://127.0.0.1:\(activePort)/api/system") else { return }

    var req = URLRequest(url: probeUrl)
    req.timeoutInterval = 0.6

    URLSession.shared.dataTask(with: req) { [weak self] _, response, _ in
      guard let self = self else { return }
      if let http = response as? HTTPURLResponse, http.statusCode == 200 {
        DispatchQueue.main.async {
          if let homeUrl = URL(string: "http://127.0.0.1:\(self.activePort)/") {
            self.webView.load(URLRequest(url: homeUrl))
          }
        }
        return
      }

      if attempt < 45 {
        DispatchQueue.global().asyncAfter(deadline: .now() + 0.12) {
          self.waitForBackendReady(attempt: attempt + 1)
        }
      } else {
        DispatchQueue.main.async {
          self.webView.loadHTMLString(
            Self.errorHtml(
              title: "Le démarrage a pris trop de temps",
              detail: "Fermez la fenêtre et rouvrez Santé de mon Mac."
            ),
            baseURL: nil
          )
        }
      }
    }.resume()
  }

  private func stopBackendProcess() {
    guard let proc = serverProcess, proc.isRunning else { return }
    let pid = proc.processIdentifier
    proc.terminate()

    for _ in 0..<6 {
      if !proc.isRunning { return }
      usleep(50_000)
    }
    if proc.isRunning && pid > 1 {
      Darwin.kill(pid, SIGKILL)
    }
  }

  private func locateEmbeddedAppDirectory() -> String? {
    if let resPath = Bundle.main.resourcePath {
      let embedded = (resPath as NSString).appendingPathComponent("app")
      let entry = (embedded as NSString).appendingPathComponent("server/index.js")
      if FileManager.default.fileExists(atPath: entry) {
        return embedded
      }
    }
    return nil
  }

  private func resolveNodeBinary() -> String? {
    let fm = FileManager.default
    let home = NSHomeDirectory()

    var candidates = [
      "/opt/homebrew/bin/node",
      "/usr/local/bin/node",
      "\(home)/.volta/bin/node",
      "\(home)/.asdf/shims/node"
    ]

    // Check nvm versions if installed
    let nvmRoot = "\(home)/.nvm/versions/node"
    if let dirs = try? fm.contentsOfDirectory(atPath: nvmRoot).sorted().reversed() {
      for d in dirs {
        candidates.append("\(nvmRoot)/\(d)/bin/node")
      }
    }

    for path in candidates {
      if fm.isExecutableFile(atPath: path) {
        return path
      }
    }

    // Fallback via login shell lookup
    let shellProc = Process()
    shellProc.executableURL = URL(fileURLWithPath: "/bin/zsh")
    shellProc.arguments = ["-lc", "command -v node"]
    let pipe = Pipe()
    shellProc.standardOutput = pipe
    shellProc.standardError = FileHandle.nullDevice
    do {
      try shellProc.run()
      shellProc.waitUntilExit()
      let data = pipe.fileHandleForReading.readDataToEndOfFile()
      if let found = String(data: data, encoding: .utf8)?.trimmingCharacters(in: .whitespacesAndNewlines),
         !found.isEmpty,
         fm.isExecutableFile(atPath: found) {
        return found
      }
    } catch {}

    return nil
  }

  private func findFreeLocalPort() -> Int {
    let sock = Darwin.socket(AF_INET, SOCK_STREAM, 0)
    guard sock >= 0 else { return 4321 }
    defer { Darwin.close(sock) }

    var addr = sockaddr_in()
    addr.sin_len = UInt8(MemoryLayout<sockaddr_in>.size)
    addr.sin_family = sa_family_t(AF_INET)
    addr.sin_port = in_port_t(0).bigEndian
    addr.sin_addr = in_addr(s_addr: inet_addr("127.0.0.1"))

    let bindRes = withUnsafePointer(to: &addr) {
      $0.withMemoryRebound(to: sockaddr.self, capacity: 1) {
        Darwin.bind(sock, $0, socklen_t(MemoryLayout<sockaddr_in>.size))
      }
    }
    guard bindRes == 0 else { return 4321 }

    var len = socklen_t(MemoryLayout<sockaddr_in>.size)
    let nameRes = withUnsafeMutablePointer(to: &addr) {
      $0.withMemoryRebound(to: sockaddr.self, capacity: 1) {
        Darwin.getsockname(sock, $0, &len)
      }
    }
    guard nameRes == 0 else { return 4321 }

    let port = Int(UInt16(bigEndian: addr.sin_port))
    return port > 0 ? port : 4321
  }

  // MARK: - Static HTML States

  private static let loadingHtml = """
  <!DOCTYPE html>
  <html lang="fr">
  <head>
    <meta charset="UTF-8" />
    <style>
      body {
        margin: 0;
        height: 100vh;
        display: flex;
        align-items: center;
        justify-content: center;
        background: #EEF2F6;
        color: #142032;
        font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif;
      }
      .card {
        background: #FFFFFF;
        border: 1px solid #DCE3EC;
        border-radius: 24px;
        padding: 36px 44px;
        text-align: center;
        box-shadow: 0 2px 8px rgba(20, 32, 50, 0.05);
      }
      .spinner {
        width: 30px;
        height: 30px;
        margin: 0 auto 16px;
        border: 3px solid #DCE3EC;
        border-top-color: #0A66E6;
        border-radius: 50%;
        animation: spin 0.75s linear infinite;
      }
      h2 { margin: 0 0 6px; font-size: 18px; font-weight: 700; }
      p { margin: 0; font-size: 13px; color: #526277; }
      @keyframes spin { to { transform: rotate(360deg); } }
    </style>
  </head>
  <body>
    <div class="card">
      <div class="spinner"></div>
      <h2>Analyse de votre Mac en cours…</h2>
      <p>Ouverture de Santé de mon Mac</p>
    </div>
  </body>
  </html>
  """

  private static func errorHtml(title: String, detail: String, showNodeDownload: Bool = false) -> String {
    let actionHtml = showNodeDownload
      ? """
        <a href="https://nodejs.org/fr/download" style="display:inline-block;margin-top:18px;padding:12px 22px;background:#0A66E6;color:#FFFFFF;text-decoration:none;border-radius:14px;font-weight:700;font-size:14px;">
          Télécharger Node.js pour Mac
        </a>
        """
      : ""
    return """
    <!DOCTYPE html>
    <html lang="fr">
    <head>
      <meta charset="UTF-8" />
      <style>
        body {
          margin: 0;
          height: 100vh;
          display: flex;
          align-items: center;
          justify-content: center;
          background: #EEF2F6;
          color: #142032;
          font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif;
          padding: 24px;
        }
        .card {
          max-width: 460px;
          background: #FFFFFF;
          border: 1px solid #DCE3EC;
          border-radius: 24px;
          padding: 32px;
          text-align: center;
        }
        h2 { margin: 0 0 10px; font-size: 18px; }
        p { margin: 0; font-size: 14px; line-height: 1.5; color: #526277; }
      </style>
    </head>
    <body>
      <div class="card">
        <h2>\(title)</h2>
        <p>\(detail)</p>
        \(actionHtml)
      </div>
    </body>
    </html>
    """
  }
}

let app = NSApplication.shared
app.setActivationPolicy(.regular)
let delegate = AppDelegate()
app.delegate = delegate
app.run()
