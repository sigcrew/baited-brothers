require 'minitest/autorun'
require 'tmpdir'
require_relative 'patch-fmt-apple-consteval'

class FmtAppleConstevalTest < Minitest::Test
  def setup
    @dir = Dir.mktmpdir
    @path = File.join(@dir, 'base.h')
    @original = "#define FMT_VERSION 110002\n" \
      "#elif defined(__apple_build_version__) && __apple_build_version__ < 14000029L\n" \
      "#  define FMT_USE_CONSTEVAL 0\n"
    File.write(@path, @original)
  end

  def teardown
    FileUtils.remove_entry(@dir)
  end

  def test_read_only_header_is_patched_once_and_permissions_restored
    File.chmod(0o444, @path)
    assert_equal :patched, FmtAppleConsteval.patch!(@path)
    assert_equal 0o444, File.stat(@path).mode & 0o777
    result = File.read(@path)
    assert_equal :already_patched, FmtAppleConsteval.patch!(@path)
    assert_equal result, File.read(@path)
    File.chmod(0o644, @path)
    File.write(@path, @original) # A fresh pod installation replaces the header.
    assert_equal :patched, FmtAppleConsteval.patch!(@path)
    assert_equal result, File.read(@path)
  end

  def test_new_version_is_not_silently_modified
    source = @original.sub('110002', '120100')
    File.write(@path, source)
    assert_raises(RuntimeError) { FmtAppleConsteval.patch!(@path) }
    assert_equal source, File.read(@path)
  end

  def test_unexpected_layout_is_not_silently_modified
    source = @original.sub('14000029L', '15000000L')
    File.write(@path, source)
    assert_raises(RuntimeError) { FmtAppleConsteval.patch!(@path) }
    assert_equal source, File.read(@path)
  end
end
