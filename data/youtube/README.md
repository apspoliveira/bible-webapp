# YouTube Transcripts Storage and Management

This directory stores downloaded YouTube sermon transcripts organized by channel.

## 📁 Directory Structure

```
data/youtube/
├── transcripts/
│   ├── 3abn-australia-radio/
│   │   ├── sermon-title-1_videoID.txt
│   │   ├── sermon-title-2_videoID.txt
│   │   └── ...
│   ├── 3abn-portugues/
│   │   └── ...
│   └── [channel-name]/
│       └── ...
├── channels.txt           # List of channels to download
├── progress.json          # Track which channels were processed
├── manifest.json          # Metadata about all downloads
├── index.json             # Searchable index of transcripts
└── download.log           # Download operation logs
```

## 🚀 Quick Start

### Fill missing channel listings

From the repository root, run `python3 scripts/list_youtube_channels.py`.
It saves missing listings under `data/youtube/listings/` and preserves existing
ones. Re-run it to resume after a failure or interruption.

### 1. Download Transcripts

```bash
# Test with at most 5 videos from each channel
python3 ../scripts/download_youtube_transcripts.py --limit 5

# Download all videos from first channel (no --limit)
python3 ../scripts/download_youtube_transcripts.py --channel "https://www.youtube.com/@3abnaustraliaradio885"

# Full download (warning: takes a very long time!)
python3 ../scripts/download_youtube_transcripts.py
```

`--limit` caps the number of videos inspected **per channel**; it is intended
for tests and does not necessarily download the full channel. Progress records
the limit used. To resume a full run, omit `--limit`: already stored transcripts
are detected by video ID, including files inside channel subdirectories.
The downloader prefers English, Portuguese or Spanish captions and falls back
to another available language. Videos without captions cannot be downloaded.
Unexpected API failures stop the run rather than marking the channel complete;
rerun the same command after resolving the error.
For long runs, `--pause 20 --wait-on-limit 60` waits 20 seconds between
transcript requests and retries a blocked video after 60 minutes.

### 2. Build Search Index

```bash
python3 ../scripts/download_youtube_transcripts.py --build-index
```

This creates `index.json` for web app searching.

### 3. Build Cross-References Index

```bash
python3 ../scripts/build_egw_youtube_index.py
```

This creates `../egw_crossrefs.js` with Bible verse cross-references.

### 4. Commit to Git

```bash
# Stage transcripts
git add transcripts/
git add progress.json
git add index.json
git add download.log

# Create commit
git commit -m "Add sermon transcripts from [channel names]"

# Push to remote
git push origin main
```

## 📝 Transcript File Format

Each transcript file is named: `{title}_{videoID}.txt`

Example: `genesis-chapter-1_dQw4w9WgXcQ.txt`

**Content format:**
```
[00:00] In the beginning, God created the heavens and the earth.
[00:15] Genesis 1 verse 1 tells us...
[00:30] Let's explore what this means.
...
```

**Key features:**
- ✓ Timestamps in `[MM:SS]` format for navigation
- ✓ Full transcript text word-by-word
- ✓ Searchable plaintext format
- ✓ Works offline
- ✓ Git-friendly (small text files)

## 🔍 Searching Transcripts

### From Web App

The search index (`index.json`) is used by the web app to find transcripts:

```javascript
// Search for a topic
const results = EGWCrossrefs.search('resurrection');
```

### From Command Line

```bash
# Search in all transcripts
grep -r "resurrection" transcripts/

# Search in specific channel
grep -r "resurrection" transcripts/3abn-australia-radio/

# Count occurrences
grep -r "resurrection" transcripts/ | wc -l
```

### Git History

See when a transcript was added:

```bash
# See all transcript additions
git log --oneline -- data/youtube/transcripts/

# See changes to a specific transcript
git log -p -- data/youtube/transcripts/3abn-australia-radio/example.txt

# See who downloaded which videos
git blame data/youtube/progress.json
```

## 🔐 Storage Considerations

### File Size

- Average transcript: 10-50 KB
- 100 videos: ~1-5 MB
- 1000 videos: ~10-50 MB
- Full backup: ~100-500 MB

### Git Best Practices

**Recommended setup:**

```bash
# 1. Create separate branch for transcripts
git checkout -b transcripts/batch-1

# 2. Download transcripts
python3 scripts/download_youtube_transcripts.py --limit 50

# 3. Commit in batches
git add data/youtube/transcripts/3abn-australia-radio/
git commit -m "Add transcripts: 3ABN Australia Radio (50 videos)"

git add data/youtube/transcripts/3abn-portugues/
git commit -m "Add transcripts: 3ABN Português (50 videos)"

# 4. Push and create pull request
git push origin transcripts/batch-1
# Then create PR on GitHub
```

**To keep repository size manageable:**

```bash
# Option 1: Use Git LFS for large files
git lfs install
git lfs track "data/youtube/transcripts/*.txt"
git add .gitattributes
git commit -m "Setup Git LFS for transcripts"

# Option 2: Compress transcripts
zip -r transcripts-backup.zip data/youtube/transcripts/
# Then delete originals before commit

# Option 3: Store only index, serve from server
# (See advanced section below)
```

## 📊 Statistics and Reporting

### View Download Progress

```bash
cat progress.json
```

Output:
```json
{
  "https://www.youtube.com/@3abnaustraliaradio885": {
    "completed_at": "2024-01-15T10:30:00",
    "video_count": 1250
  },
  ...
}
```

### View Download Index

```bash
cat index.json
```

Includes:
- List of all channels
- List of all videos
- File paths and sizes
- Download dates
- Total statistics

### Generate Reports

```bash
# Count transcripts by channel
python3 scripts/count_transcripts.py

# Show statistics
python3 scripts/transcript_stats.py
```

## 🔄 Resuming Downloads

Downloads can be resumed if interrupted:

```bash
# Check progress
cat progress.json

# Resume download
python3 scripts/download_youtube_transcripts.py

# Only download new videos since last run
python3 scripts/download_youtube_transcripts.py --new-only
```

## 🧹 Maintenance

### Clear Cache and Restart

```bash
python3 scripts/download_youtube_transcripts.py --clear-cache
```

### Remove Specific Channel

```bash
rm -rf data/youtube/transcripts/channel-name/
```

Then update `progress.json` and commit.

### Update Channel List

Edit `channels.txt`:
1. Add new channels in format: `Channel Name - https://www.youtube.com/@channelname`
2. Run downloader
3. Commit changes

## 🌐 Serving Transcripts

### Local (Dev)

The web app serves transcripts directly from `data/youtube/transcripts/`.

```javascript
// Access transcript
fetch('data/youtube/transcripts/3abn-australia-radio/example_videoID.txt')
  .then(r => r.text())
  .then(text => console.log(text));
```

### GitHub Pages

Transcripts are served from the GitHub repository:

```
https://raw.githubusercontent.com/apspoliveira/bible-webapp/main/data/youtube/transcripts/...
```

### Full-Text Search

The app can build an FTS index:

```bash
python3 scripts/build_fts_index.py
```

This creates a searchable SQLite database of all transcripts.

## 📱 Mobile/Offline Consideration

Transcripts are stored as plaintext files for:
- ✓ Easy offline access
- ✓ Search with standard tools
- ✓ Git version control
- ✓ Manual browsing
- ✓ Import into other systems

## 🚀 Advanced: CI/CD Automation

Create `.github/workflows/download-transcripts.yml`:

```yaml
name: Download New Transcripts

on:
  schedule:
    # Run monthly
    - cron: '0 0 1 * *'
  workflow_dispatch:

jobs:
  download:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      
      - name: Set up Python
        uses: actions/setup-python@v4
        with:
          python-version: '3.11'
      
      - name: Install dependencies
        run: pip install -r requirements-egw.txt
      
      - name: Download transcripts
        run: python3 scripts/download_youtube_transcripts.py --limit 10
      
      - name: Build index
        run: python3 scripts/download_youtube_transcripts.py --build-index
      
      - name: Commit changes
        run: |
          git config user.name "GitHub Actions"
          git config user.email "actions@github.com"
          git add data/youtube/
          git commit -m "Auto: Update transcripts" || true
          git push
```

## 📞 Troubleshooting

### "Transcripts disabled" errors

Some videos don't have transcripts. The script skips these automatically.

### YouTube rate limiting

The script includes delays to avoid rate limiting. If you still hit limits:
- Reduce `--limit` per channel
- Run fewer channels at once
- Wait 24 hours before retrying

### Large files in git

If repository becomes too large:
```bash
# See largest files
git rev-list --all --objects | sort -k2 | tail -20

# Remove from history
git filter-branch --tree-filter 'rm -f data/youtube/transcripts/*.txt' -- --all
```

## 📄 License

Transcripts are copyrighted by their respective YouTube channel owners and are
stored for personal use, research, and study purposes only.

Refer to individual YouTube channels' terms of service for usage rights.

## 🤝 Contributing

To add transcripts from more channels:

1. Edit `channels.txt`
2. Add channel: `Channel Name - https://www.youtube.com/@channelname`
3. Run downloader
4. Create pull request

---

**Note**: The first full download may take 24+ hours depending on the number
of channels and videos. Use `--limit` to test first!
