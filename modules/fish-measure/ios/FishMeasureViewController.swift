import ARKit
import SceneKit
import UIKit

/// 화면 가운데 조준점으로 주둥이 끝과 꼬리 끝을 차례로 찍어 두 점 사이 거리를 잰다.
/// LiDAR 기기는 메시로 표면을 바로 찾고, 없는 기기는 평면 추정에 기댄다.
final class FishMeasureViewController: UIViewController, ARSessionDelegate {
  private let completion: (Double?) -> Void
  private var didFinish = false

  private let sceneView = ARSCNView()
  private let reticle = UIView()
  private let statusLabel = UILabel()
  private let lengthLabel = UILabel()
  private let accuracyLabel = UILabel()
  private let markButton = UIButton(type: .system)
  private let useButton = UIButton(type: .system)
  private let resetButton = UIButton(type: .system)
  private let closeButton = UIButton(type: .system)

  private var startPoint: SIMD3<Float>?
  private var endPoint: SIMD3<Float>?
  private var aimPoint: SIMD3<Float>?
  private var trackingReady = false
  private var markerNodes: [SCNNode] = []
  private let lineNode = SCNNode()

  private let hasLiDAR = ARWorldTrackingConfiguration.supportsSceneReconstruction(.mesh)
  private let teal = UIColor(red: 0.09, green: 0.46, blue: 0.43, alpha: 1)
  private let orange = UIColor(red: 0.91, green: 0.35, blue: 0.16, alpha: 1)
  private let ink = UIColor(red: 0.04, green: 0.15, blue: 0.19, alpha: 1)

  init(completion: @escaping (Double?) -> Void) {
    self.completion = completion
    super.init(nibName: nil, bundle: nil)
  }

  @available(*, unavailable)
  required init?(coder: NSCoder) {
    fatalError("init(coder:) is not supported")
  }

  override func viewDidLoad() {
    super.viewDidLoad()
    view.backgroundColor = .black
    sceneView.translatesAutoresizingMaskIntoConstraints = false
    sceneView.session.delegate = self
    sceneView.automaticallyUpdatesLighting = true
    sceneView.scene.rootNode.addChildNode(lineNode)
    view.addSubview(sceneView)

    reticle.translatesAutoresizingMaskIntoConstraints = false
    reticle.isUserInteractionEnabled = false
    reticle.layer.borderWidth = 2
    reticle.layer.cornerRadius = 14
    view.addSubview(reticle)

    let panel = UIView()
    panel.translatesAutoresizingMaskIntoConstraints = false
    panel.backgroundColor = UIColor.white.withAlphaComponent(0.94)
    panel.layer.cornerRadius = 16
    view.addSubview(panel)

    statusLabel.numberOfLines = 0
    statusLabel.font = .systemFont(ofSize: 15, weight: .semibold)
    statusLabel.textColor = ink
    lengthLabel.font = .monospacedDigitSystemFont(ofSize: 34, weight: .heavy)
    lengthLabel.textColor = ink
    accuracyLabel.numberOfLines = 0
    accuracyLabel.font = .systemFont(ofSize: 12)
    accuracyLabel.textColor = .darkGray
    accuracyLabel.text = hasLiDAR
      ? "LiDAR로 측정합니다. 물고기를 평평한 곳에 곧게 펴 두면 가장 정확합니다."
      : "이 기기는 LiDAR가 없어 2~5cm 오차가 날 수 있어요. 바닥에 물고기를 곧게 펴 두고 재 주세요."

    style(markButton, filled: true)
    style(useButton, filled: true)
    style(resetButton, filled: false)
    markButton.addTarget(self, action: #selector(markTapped), for: .touchUpInside)
    useButton.addTarget(self, action: #selector(useTapped), for: .touchUpInside)
    resetButton.setTitle("다시 재기", for: .normal)
    resetButton.addTarget(self, action: #selector(resetTapped), for: .touchUpInside)

    let buttons = UIStackView(arrangedSubviews: [resetButton, useButton, markButton])
    buttons.axis = .horizontal
    buttons.spacing = 8
    buttons.distribution = .fillEqually

    let stack = UIStackView(arrangedSubviews: [statusLabel, lengthLabel, accuracyLabel, buttons])
    stack.axis = .vertical
    stack.spacing = 10
    stack.translatesAutoresizingMaskIntoConstraints = false
    panel.addSubview(stack)

    closeButton.translatesAutoresizingMaskIntoConstraints = false
    closeButton.setTitle("닫기", for: .normal)
    closeButton.setTitleColor(.white, for: .normal)
    closeButton.titleLabel?.font = .systemFont(ofSize: 16, weight: .bold)
    closeButton.backgroundColor = UIColor.black.withAlphaComponent(0.45)
    closeButton.layer.cornerRadius = 18
    closeButton.contentEdgeInsets = UIEdgeInsets(top: 8, left: 14, bottom: 8, right: 14)
    closeButton.addTarget(self, action: #selector(closeTapped), for: .touchUpInside)
    view.addSubview(closeButton)

    let guide = view.safeAreaLayoutGuide
    NSLayoutConstraint.activate([
      sceneView.topAnchor.constraint(equalTo: view.topAnchor),
      sceneView.bottomAnchor.constraint(equalTo: view.bottomAnchor),
      sceneView.leadingAnchor.constraint(equalTo: view.leadingAnchor),
      sceneView.trailingAnchor.constraint(equalTo: view.trailingAnchor),

      reticle.centerXAnchor.constraint(equalTo: view.centerXAnchor),
      reticle.centerYAnchor.constraint(equalTo: view.centerYAnchor),
      reticle.widthAnchor.constraint(equalToConstant: 28),
      reticle.heightAnchor.constraint(equalToConstant: 28),

      closeButton.topAnchor.constraint(equalTo: guide.topAnchor, constant: 12),
      closeButton.leadingAnchor.constraint(equalTo: guide.leadingAnchor, constant: 16),

      panel.leadingAnchor.constraint(equalTo: guide.leadingAnchor, constant: 12),
      panel.trailingAnchor.constraint(equalTo: guide.trailingAnchor, constant: -12),
      panel.bottomAnchor.constraint(equalTo: guide.bottomAnchor, constant: -12),

      stack.topAnchor.constraint(equalTo: panel.topAnchor, constant: 16),
      stack.bottomAnchor.constraint(equalTo: panel.bottomAnchor, constant: -16),
      stack.leadingAnchor.constraint(equalTo: panel.leadingAnchor, constant: 16),
      stack.trailingAnchor.constraint(equalTo: panel.trailingAnchor, constant: -16),

      buttons.heightAnchor.constraint(equalToConstant: 48),
    ])

    render()
  }

  override func viewWillAppear(_ animated: Bool) {
    super.viewWillAppear(animated)
    let configuration = ARWorldTrackingConfiguration()
    configuration.planeDetection = [.horizontal, .vertical]
    if hasLiDAR {
      configuration.sceneReconstruction = .mesh
    }
    if ARWorldTrackingConfiguration.supportsFrameSemantics(.sceneDepth) {
      configuration.frameSemantics.insert(.sceneDepth)
    }
    sceneView.session.run(configuration, options: [.resetTracking, .removeExistingAnchors])
  }

  override func viewWillDisappear(_ animated: Bool) {
    super.viewWillDisappear(animated)
    sceneView.session.pause()
  }

  // MARK: - ARSessionDelegate

  func session(_ session: ARSession, didUpdate frame: ARFrame) {
    if case .normal = frame.camera.trackingState {
      trackingReady = true
    } else {
      trackingReady = false
    }
    aimPoint = trackingReady ? raycastCenter() : nil
    if let start = startPoint, endPoint == nil, let aim = aimPoint {
      drawLine(from: start, to: aim)
    }
    render()
  }

  func session(_ session: ARSession, didFailWithError error: Error) {
    statusLabel.text = "AR을 시작하지 못했습니다. 카메라 권한을 확인해 주세요."
  }

  // MARK: - Actions

  @objc private func markTapped() {
    guard let aim = aimPoint else { return }
    if startPoint == nil {
      startPoint = aim
      addMarker(at: aim)
    } else if endPoint == nil {
      endPoint = aim
      addMarker(at: aim)
      if let start = startPoint {
        drawLine(from: start, to: aim)
      }
    }
    UIImpactFeedbackGenerator(style: .medium).impactOccurred()
    render()
  }

  @objc private func useTapped() {
    guard let length = measuredLengthCm() else { return }
    finish(with: length)
  }

  @objc private func resetTapped() {
    startPoint = nil
    endPoint = nil
    markerNodes.forEach { $0.removeFromParentNode() }
    markerNodes.removeAll()
    lineNode.geometry = nil
    render()
  }

  @objc private func closeTapped() {
    finish(with: nil)
  }

  // MARK: - Measuring

  private func raycastCenter() -> SIMD3<Float>? {
    let center = CGPoint(x: sceneView.bounds.midX, y: sceneView.bounds.midY)
    guard let query = sceneView.raycastQuery(from: center, allowing: .estimatedPlane, alignment: .any),
          let result = sceneView.session.raycast(query).first else {
      return nil
    }
    let column = result.worldTransform.columns.3
    return SIMD3<Float>(column.x, column.y, column.z)
  }

  /// 표시·저장 모두 0.5cm 단위로 반올림한다.
  private func measuredLengthCm() -> Double? {
    guard let start = startPoint else { return nil }
    guard let end = endPoint ?? aimPoint else { return nil }
    let centimetres = Double(simd_distance(start, end)) * 100
    return (centimetres * 2).rounded() / 2
  }

  private func addMarker(at point: SIMD3<Float>) {
    let sphere = SCNSphere(radius: 0.004)
    sphere.firstMaterial?.diffuse.contents = teal
    sphere.firstMaterial?.lightingModel = .constant
    let node = SCNNode(geometry: sphere)
    node.simdPosition = point
    sceneView.scene.rootNode.addChildNode(node)
    markerNodes.append(node)
  }

  private func drawLine(from start: SIMD3<Float>, to end: SIMD3<Float>) {
    let length = simd_distance(start, end)
    guard length > 0.001 else {
      lineNode.geometry = nil
      return
    }
    let cylinder = SCNCylinder(radius: 0.0015, height: CGFloat(length))
    cylinder.firstMaterial?.diffuse.contents = orange
    cylinder.firstMaterial?.lightingModel = .constant
    lineNode.geometry = cylinder
    lineNode.simdPosition = (start + end) / 2
    // SCNCylinder는 y축 방향으로 서 있으므로 y축을 두 점을 잇는 방향으로 돌린다.
    let direction = simd_normalize(end - start)
    let up = SIMD3<Float>(0, 1, 0)
    let axis = simd_cross(up, direction)
    let angle = acos(simd_clamp(simd_dot(up, direction), -1, 1))
    if simd_length(axis) < 1e-6 {
      lineNode.simdOrientation = simd_quatf(angle: direction.y < 0 ? .pi : 0, axis: SIMD3<Float>(1, 0, 0))
    } else {
      lineNode.simdOrientation = simd_quatf(angle: angle, axis: simd_normalize(axis))
    }
  }

  // MARK: - UI

  private func render() {
    let canAim = aimPoint != nil
    reticle.layer.borderColor = (canAim ? orange : UIColor.white.withAlphaComponent(0.6)).cgColor

    if let length = measuredLengthCm() {
      lengthLabel.text = String(format: "%.1f cm", length)
    } else {
      lengthLabel.text = "-- cm"
    }

    let finished = endPoint != nil
    markButton.isHidden = finished
    useButton.isHidden = !finished
    resetButton.isHidden = startPoint == nil
    markButton.isEnabled = canAim
    markButton.alpha = canAim ? 1 : 0.4
    markButton.setTitle(startPoint == nil ? "주둥이 끝 찍기" : "꼬리 끝 찍기", for: .normal)
    useButton.setTitle("이 길이 쓰기", for: .normal)

    if !trackingReady {
      statusLabel.text = "휴대폰을 천천히 움직여 주변을 인식시켜 주세요."
    } else if !canAim {
      statusLabel.text = "물고기가 놓인 바닥이나 표면에 가운데 원을 맞춰 주세요."
    } else if startPoint == nil {
      statusLabel.text = "가운데 원을 물고기 주둥이 끝에 맞추고 눌러 주세요."
    } else if !finished {
      statusLabel.text = "꼬리지느러미 끝까지 옮긴 뒤 눌러 주세요."
    } else {
      statusLabel.text = "측정한 길이를 확인해 주세요."
    }
  }

  private func style(_ button: UIButton, filled: Bool) {
    button.titleLabel?.font = .systemFont(ofSize: 16, weight: .bold)
    button.layer.cornerRadius = 10
    if filled {
      button.backgroundColor = teal
      button.setTitleColor(.white, for: .normal)
    } else {
      button.backgroundColor = .white
      button.layer.borderWidth = 2
      button.layer.borderColor = teal.cgColor
      button.setTitleColor(teal, for: .normal)
    }
  }

  private func finish(with length: Double?) {
    guard !didFinish else { return }
    didFinish = true
    sceneView.session.pause()
    dismiss(animated: true) { [completion] in
      completion(length)
    }
  }
}
