#!/bin/bash
# Quick start guide for EGW Cross-references Integration

set -e

REPO_ROOT="$( cd "$( dirname "${BASH_SOURCE[0]}" )" && pwd )"
SCRIPTS_DIR="$REPO_ROOT/scripts"
PYTHON="${PYTHON:-python3}"

echo "========================================"
echo "  EGW Cross-references Integration"
echo "========================================"
echo

# Check Python
echo "[1/5] Checking Python installation..."
if ! command -v $PYTHON &> /dev/null; then
    echo "ERROR: Python 3 not found. Install Python 3.7+"
    exit 1
fi

PYTHON_VERSION=$($PYTHON --version 2>&1 | awk '{print $2}')
echo "✓ Python $PYTHON_VERSION found"
echo

# Install dependencies
echo "[2/5] Installing dependencies..."
if [ -f "$REPO_ROOT/requirements-egw.txt" ]; then
    echo "Installing from requirements-egw.txt..."
    $PYTHON -m pip install -q -r "$REPO_ROOT/requirements-egw.txt"
    echo "✓ Dependencies installed"
else
    echo "WARN: requirements-egw.txt not found"
fi
echo

# Check channels file
echo "[3/5] Checking channels configuration..."
CHANNELS_FILE="$REPO_ROOT/data/youtube/channels.txt"
if [ -f "$CHANNELS_FILE" ]; then
    NUM_CHANNELS=$(grep -v '^#' "$CHANNELS_FILE" | grep -c ' - https://' || echo "0")
    echo "✓ Found $NUM_CHANNELS channels in channels.txt"
else
    echo "ERROR: channels.txt not found"
    echo "Expected at: $CHANNELS_FILE"
    exit 1
fi
echo

# Show menu
echo "[4/5] Select build mode:"
echo
echo "  1) Quick test (first channel, 5 videos)"
echo "  2) Medium build (first 5 channels, 10 videos each)"
echo "  3) Full build (all channels)"
echo "  4) Cancel"
echo

read -p "Choose (1-4): " choice

case $choice in
    1)
        echo
        echo "[5/5] Running quick test build..."
        FIRST_CHANNEL=$(grep -v '^#' "$CHANNELS_FILE" | grep ' - https://' | head -1 | awk -F' - ' '{print $2}')
        echo "Using channel: $FIRST_CHANNEL"
        $PYTHON "$SCRIPTS_DIR/build_egw_youtube_index.py" \
            --channel "$FIRST_CHANNEL" \
            --limit 5
        ;;
    2)
        echo
        echo "[5/5] Running medium build..."
        $PYTHON "$SCRIPTS_DIR/build_egw_youtube_index.py" \
            --limit 10
        ;;
    3)
        echo
        echo "[5/5] Running full build (this may take a while)..."
        $PYTHON "$SCRIPTS_DIR/build_egw_youtube_index.py"
        ;;
    4)
        echo "Cancelled"
        exit 0
        ;;
    *)
        echo "Invalid choice"
        exit 1
        ;;
esac

echo
echo "========================================"
echo "  Build Complete!"
echo "========================================"
echo

# Check output
OUTPUT_FILE="$REPO_ROOT/data/egw_crossrefs.js"
if [ -f "$OUTPUT_FILE" ]; then
    SIZE=$(du -h "$OUTPUT_FILE" | cut -f1)
    echo "✓ Output file created: $OUTPUT_FILE ($SIZE)"
    echo
    echo "Next steps:"
    echo "  1. Load the app in browser"
    echo "  2. Cross-references will appear on Bible verses"
    echo "  3. Check console for 'EGW_CROSSREFS loaded' message"
else
    echo "ERROR: Output file not created"
    exit 1
fi

echo
echo "For more details, see: docs/egw/EGW_INTEGRATION_README.md"
