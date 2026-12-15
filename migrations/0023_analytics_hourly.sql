-- Materialize counts only. Raw events remain the authority for partial hours,
-- link rankings and referrers. Triggers also cover older Worker deployments.
CREATE TABLE analytics_hourly (
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  hour_start INTEGER NOT NULL,
  views INTEGER NOT NULL,
  clicks INTEGER NOT NULL,
  unattributed INTEGER NOT NULL,
  PRIMARY KEY (profile_id, hour_start)
) WITHOUT ROWID;
--> statement-breakpoint
CREATE TRIGGER analytics_hourly_insert AFTER INSERT ON analytics_events
BEGIN
  INSERT INTO analytics_hourly (profile_id, hour_start, views, clicks, unattributed)
  VALUES (NEW.profile_id, (NEW.occurred_at / 3600000) * 3600000,
    NEW.kind = 'view', NEW.kind = 'click', NEW.kind = 'view' AND NEW.referrer_host IS NULL)
  ON CONFLICT (profile_id, hour_start) DO UPDATE SET
    views = views + excluded.views, clicks = clicks + excluded.clicks,
    unattributed = unattributed + excluded.unattributed;
END;
--> statement-breakpoint
CREATE TRIGGER analytics_hourly_delete AFTER DELETE ON analytics_events
BEGIN
  UPDATE analytics_hourly SET
    views = views - (OLD.kind = 'view'), clicks = clicks - (OLD.kind = 'click'),
    unattributed = unattributed - (OLD.kind = 'view' AND OLD.referrer_host IS NULL)
  WHERE profile_id = OLD.profile_id AND hour_start = (OLD.occurred_at / 3600000) * 3600000;
  DELETE FROM analytics_hourly
  WHERE profile_id = OLD.profile_id AND hour_start = (OLD.occurred_at / 3600000) * 3600000
    AND views = 0 AND clicks = 0;
END;
--> statement-breakpoint
INSERT OR REPLACE INTO analytics_hourly (profile_id, hour_start, views, clicks, unattributed)
SELECT profile_id, (occurred_at / 3600000) * 3600000, sum(kind = 'view'), sum(kind = 'click'),
       sum(kind = 'view' AND referrer_host IS NULL)
FROM analytics_events GROUP BY profile_id, (occurred_at / 3600000);
