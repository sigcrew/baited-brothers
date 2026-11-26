Pod::Spec.new do |s|
  s.name           = 'FishMeasure'
  s.version        = '0.1.0'
  s.summary        = 'ARKit two-point fish length measurement'
  s.description    = 'Presents an ARKit view where the angler marks the snout and tail tip to read the total length.'
  s.author         = 'SIGCREW'
  s.homepage       = 'https://sigcrew.github.io/baited-brothers/'
  s.license        = { :type => 'UNLICENSED' }
  s.platforms      = { :ios => '15.1' }
  s.source         = { :git => '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks     = 'ARKit', 'SceneKit'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
  s.source_files   = '**/*.{h,m,swift}'
end
