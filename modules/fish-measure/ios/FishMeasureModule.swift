import ARKit
import ExpoModulesCore

public class FishMeasureModule: Module {
  public func definition() -> ModuleDefinition {
    Name("FishMeasure")

    Function("isSupported") { () -> Bool in
      ARWorldTrackingConfiguration.isSupported
    }

    // 장면 재구성(메시)을 지원하면 LiDAR가 있는 기기다.
    Function("hasLiDAR") { () -> Bool in
      ARWorldTrackingConfiguration.supportsSceneReconstruction(.mesh)
    }

    AsyncFunction("measure") { (promise: Promise) in
      guard ARWorldTrackingConfiguration.isSupported,
            let presenter = self.appContext?.utilities?.currentViewController() else {
        promise.resolve(nil)
        return
      }
      let controller = FishMeasureViewController { lengthCm in
        promise.resolve(lengthCm)
      }
      controller.modalPresentationStyle = .fullScreen
      presenter.present(controller, animated: true)
    }.runOnQueue(.main)
  }
}
