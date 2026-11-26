-- 앱이 보내는 분석 이벤트 이름을 운영 DB 허용 목록과 맞춘다.
-- 1. 공유 카드 이벤트(share_card_*, share_sheet_opened)가 운영 DB 목록에 빠져 있어
--    공유 기록이 모두 거부되고 있었다(20260810051047 마이그레이션이 운영에 적용되지 않음).
-- 2. 한 해 낚시 화면 이벤트(year_stats_viewed, year_stats_shared)를 추가한다.
alter table public.analytics_events
  drop constraint if exists analytics_events_event_name_check;

alter table public.analytics_events
  add constraint analytics_events_event_name_check check (
    event_name in (
      'app_opened',
      'collection_viewed',
      'fish_detail_viewed',
      'catch_card_opened',
      'share_card_previewed',
      'share_card_location_changed',
      'share_sheet_opened',
      'share_card_failed',
      'catch_flow_started',
      'location_choice_selected',
      'camera_opened',
      'photo_captured',
      'analysis_result_viewed',
      'catch_save_started',
      'catch_save_succeeded',
      'catch_save_failed',
      'photo_upload_failed',
      'photo_library_save_succeeded',
      'photo_library_save_failed',
      'permission_prompted',
      'permission_result',
      'ai_analysis_started',
      'ai_analysis_succeeded',
      'ai_analysis_rejected',
      'ai_analysis_failed',
      'ai_candidate_confirmed',
      'manual_species_confirmed',
      'catch_created',
      'catch_updated',
      'catch_deleted',
      'trip_created',
      'trip_updated',
      'trip_completed',
      'trip_canceled',
      'trip_deleted',
      'year_stats_viewed',
      'year_stats_shared'
    )
  );
