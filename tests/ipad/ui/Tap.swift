// 真的用手指点 iPad 的屏幕。按钮在哪里、游戏到哪一步了，都去问测试服务器（网页会一直报告）
import XCTest

final class Tap: XCTestCase {
  let env = ProcessInfo.processInfo.environment
  var url: String { env["ZT_URL"] ?? "" }
  var id = ""
  let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")

  func testLandscape() { play("landscape", .landscapeLeft) }
  func testPortrait() { play("portrait", .portrait) }

  func testDuo() { together() }

  // ---------- 小工具 ----------
  func log(_ line: String) {
    var r = URLRequest(url: URL(string: url + "log")!); r.httpMethod = "POST"; r.httpBody = (id + " " + line).data(using: .utf8)
    let done = expectation(description: "log"); URLSession.shared.dataTask(with: r) { _, _, _ in done.fulfill() }.resume(); wait(for: [done], timeout: 10)
  }
  func check(_ ok: Bool, _ name: String) { log((ok ? "PASS " : "FAIL ") + name); if !ok { shot("fail-" + name) } }
  func state() -> [String: Any] {
    guard let d = try? Data(contentsOf: URL(string: url + "state?id=" + id)!), let o = try? JSONSerialization.jsonObject(with: d) as? [String: Any] else { return [:] }
    return o
  }
  func num(_ k: String) -> Double { state()[k] as? Double ?? 0 }
  func until(_ sec: Double = 20, _ ok: ([String: Any]) -> Bool) -> Bool {
    let end = Date().addingTimeInterval(sec)
    while Date() < end { if ok(state()) { return true }; usleep(200_000) }
    return false
  }
  func shot(_ name: String) { try? XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: "\(env["ZT_OUT"] ?? "/tmp")/\(id)-\(name).png")) }
  func at(_ k: String, dx: Double = 0) -> XCUICoordinate {
    let p = (state()["at"] as? [String: [Double]])?[k] ?? [0.5, 0.5]
    return safari.coordinate(withNormalizedOffset: CGVector(dx: p[0] + dx, dy: p[1]))
  }
  func open(_ name: String, _ more: String = "") { id = name; XCUIDevice.shared.system.open(URL(string: "\(url)?id=\(id)\(more)")!) }

  // ---------- 两个人玩：另一个人是电脑上的 Chrome ----------
  func friend() -> [String: Any] { let me = id; id = "partner"; defer { id = me }; return state() }
  func friendUntil(_ sec: Double = 20, _ ok: ([String: Any]) -> Bool) -> Bool { let end = Date().addingTimeInterval(sec); while Date() < end { if ok(friend()) { return true }; usleep(200_000) }; return false }
  func playTogether() {
    let on = until(60) { $0["players"] as? Double == 2 && $0["state"] as? String == "play" }; check(on, "两个人的一局开始了"); if !on { return }   // 没开始就别往下点了，不然会出现假的“通过”
    at("fly").press(forDuration: 2.5); check(until(5) { ($0["top"] as? Double ?? 0) > 4 }, "iPad 能飞")
    check(friendUntil(10) { ($0["friendTop"] as? Double ?? 0) > 4 }, "电脑上看到 iPad 飞"); check(until(20) { ($0["friendTop"] as? Double ?? 0) > 2 }, "iPad 上看到电脑飞"); shot("play")
  }
  // 等按钮出来再点；点了没反应就记下来，再点一次
  func tap(_ k: String, _ name: String, _ sec: Double = 20, _ ok: ([String: Any]) -> Bool) {
    guard until(20, { ($0["at"] as? [String: [Double]])?[k] != nil }) else { return check(false, name + "：按钮没有出来") }
    for n in 1...3 { at(k).tap(); if until(sec, ok) { return check(true, name) }
      log("漏点：第 \(n) 下没反应，" + name + "。网页最近收到：" + (state()["last"] as? String ?? "")); shot("miss-\(n)-" + name) }
    check(false, name)
  }
  func together() {
    continueAfterFailure = true
    XCUIDevice.shared.orientation = .landscapeLeft; safari.activate()
    id = "duo-join"; check(friendUntil(60) { ($0["code"] as? String ?? "").count == 4 }, "电脑开好房间")
    open("duo-join", "&room=" + (friend()["code"] as? String ?? ""))
    check(until(120) { $0["up"] as? Bool == true }, "点网址就进了房间"); playTogether()
    XCUIDevice.shared.press(.home); check(friendUntil(15) { $0["state"] as? String == "pause" }, "iPad 切出去，电脑也停下来等"); sleep(2)
    safari.activate(); check(until(30) { $0["up"] as? Bool == true && ["pause", "play"].contains($0["state"] as? String ?? "") }, "切回来还在一起"); sleep(1)
    if state()["state"] as? String == "pause" { at("resume").tap() }
    check(until(20) { $0["state"] as? String == "play" } && friendUntil(10) { $0["state"] as? String == "play" }, "接着玩"); log("DONE")

    open("duo-host"); check(until(60) { $0["state"] as? String == "menu" && $0["players"] as? Double == 1 }, "重新打开"); sleep(1)
    tap("duo", "点“两个人玩”", 6) { ($0["at"] as? [String: [Double]])?["open"] != nil }; shot("pick")
    tap("open", "iPad 开房间") { ($0["code"] as? String ?? "").count == 4 }; shot("room")
    check(until(40) { $0["up"] as? Bool == true }, "电脑进来了"); sleep(1); shot("ready")
    tap("go", "点“开始”") { $0["state"] as? String != "menu" }; playTogether(); log("DONE")
  }

  // ---------- 从菜单点到换地图 ----------
  func play(_ name: String, _ turn: UIDeviceOrientation) {
    continueAfterFailure = true
    XCUIDevice.shared.orientation = turn
    safari.activate()
    open(name + "-taps")
    let wide = turn != .portrait
    check(until(120) { $0["map"] != nil && $0["wide"] as? Bool == wide }, "Safari 打开游戏")   // 第一次打开很慢
    sleep(1)
    if state()["map"] as? String != "sea" { tap("sea", "点“海底”", 15) { $0["map"] as? String == "sea" } }; shot("1-menu")
    at("start").tap(); check(until { $0["state"] as? String == "play" }, "点“开始玩”")
    at("fly").press(forDuration: 2.5); check(until(5) { ($0["top"] as? Double ?? 0) > 4 }, "按住“游”能升高"); shot("2-swim")
    let x = num("x"); at("pad").press(forDuration: 0.1, thenDragTo: at("pad", dx: wide ? 0.07 : 0.1), withVelocity: .slow, thenHoldForDuration: 1.5)
    check(until(5) { ($0["x"] as? Double ?? 0) > x + 1 }, "推摇杆能走")
    at("ice").tap(); let n = num("shotsFired"); at("shoot").press(forDuration: 1)
    check(until(5) { $0["gun"] as? Double == 1 && ($0["shotsFired"] as? Double ?? 0) > n }, "换冰枪、开枪"); shot("3-shoot")
    at("pause").tap(); check(until { $0["state"] as? String == "pause" }, "点“暂停”"); usleep(600_000)
    at("other").tap(); check(until(40) { $0["map"] as? String == "school" && $0["state"] as? String == "play" }, "暂停里去学校"); shot("4-school")
    log("DONE")

    // 再让网页自己从头检查一遍
    open(name + "-auto", "&auto=1")
    let end = Date().addingTimeInterval(150)
    while Date() < end { if state()["finished"] as? Bool == true { break }; usleep(500_000) }
    shot("end")
  }
}
