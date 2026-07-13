import json
import sys

with open('/tmp/weather.json') as f:
    data = json.load(f)

items = data['response']['body']['items']['item']
print(f"baseDate: {items[0]['baseDate']}, baseTime: {items[0]['baseTime']}", file=sys.stderr)

# Group by fcstTime
from collections import OrderedDict
by_time = OrderedDict()
for item in items:
    t = item['fcstTime']
    if t not in by_time:
        by_time[t] = {}
    cat = item['category']
    if cat in ['TMP', 'SKY', 'PTY', 'POP', 'REH']:
        by_time[t][cat] = item['fcstValue']

# Output as JSON array
result = []
for time_str, data_dict in sorted(by_time.items()):
    if data_dict:  # only if has needed data
        h = time_str[:2]
        m = time_str[2:4]
        result.append({
            'time': f"{int(h):02d}:{m}",
            'tmp': data_dict.get('TMP'),
            'pop': data_dict.get('POP'),
            'sky': data_dict.get('SKY'),
            'pty': data_dict.get('PTY'),
            'reh': data_dict.get('REH')
        })

print(json.dumps(result, ensure_ascii=False, indent=2))
