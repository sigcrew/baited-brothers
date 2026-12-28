# Temporary compatibility patch for RN 0.81's pinned fmt 11.0.2.
# https://github.com/fmtlib/fmt/issues/4740
module FmtAppleConsteval
  ORIGINAL = '#elif defined(__apple_build_version__) && __apple_build_version__ < 14000029L'
  PATCHED = '#elif defined(__apple_build_version__) // fmt 11.0.2 Apple consteval compatibility'

  def self.patch!(path)
    source = File.read(path)
    unless source.match?(/^#define FMT_VERSION 110002$/)
      raise 'fmt version changed; review/remove the Apple consteval compatibility patch.'
    end
    return :already_patched if source.include?(PATCHED) && !source.include?(ORIGINAL)
    unless source.scan(ORIGINAL).length == 1 && !source.include?(PATCHED)
      raise 'Unexpected fmt base.h layout; refusing to apply the consteval patch.'
    end

    # CocoaPods may install read-only headers. Restore the original file mode.
    mode = File.stat(path).mode & 0o777
    begin
      File.chmod(mode | 0o200, path)
      File.write(path, source.sub(ORIGINAL, PATCHED))
    ensure
      File.chmod(mode, path)
    end
    :patched
  end
end
