package server

import (
	"fmt"
	"time"
)

func (d documentModel) EditorSources() []Source {
	if d.Item != nil && len(d.Item.Sources) > 0 {
		return d.Item.Sources
	}
	return []Source{{}}
}

func (d documentModel) EditorZone() string {
	zone := "Asia/Shanghai"
	day := time.Now()
	if d.Item != nil {
		zone = d.Item.Timezone
	}
	loc, err := time.LoadLocation(zone)
	if err != nil {
		return zone
	}
	if d.Item != nil {
		if d.Item.Start.At != nil {
			day = *d.Item.Start.At
		} else if d.Item.Start.Date != nil {
			if start, err := time.ParseInLocation(time.DateOnly, *d.Item.Start.Date, loc); err == nil {
				day = start.Add(12 * time.Hour)
			}
		}
	}
	_, seconds := day.In(loc).Zone()
	sign := '+'
	if seconds < 0 {
		sign, seconds = '-', -seconds
	}
	return fmt.Sprintf("%s · UTC%c%02d:%02d", zone, sign, seconds/3600, seconds%3600/60)
}

func (d documentModel) FormatDateTime(v time.Time) string {
	return d.FormatDate(Endpoint{At: &v}, "UTC") + " UTC"
}
