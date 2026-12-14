#!/usr/bin/env python3
"""
Verification script for EGW Integration installation and setup.
Run this to verify all components are properly installed.
"""

import sys
from pathlib import Path

# ANSI colors
GREEN = '\033[92m'
RED = '\033[91m'
YELLOW = '\033[93m'
BLUE = '\033[94m'
RESET = '\033[0m'

def check(condition, message):
    """Check a condition and print result."""
    if condition:
        print(f"{GREEN}✓{RESET} {message}")
        return True
    else:
        print(f"{RED}✗{RESET} {message}")
        return False

def warn(message):
    """Print warning."""
    print(f"{YELLOW}⚠{RESET} {message}")

def info(message):
    """Print info."""
    print(f"{BLUE}ℹ{RESET} {message}")

def main():
    print(f"\n{BLUE}{'='*60}")
    print("  EGW Integration Verification")
    print(f"{'='*60}{RESET}\n")

    repo_root = Path(__file__).parent
    all_good = True

    # 1. Check Python scripts
    print(f"{BLUE}1. Checking Python scripts...{RESET}")
    scripts = [
        'scripts/download_youtube_transcripts.py',
        'scripts/build_egw_youtube_index.py',
        'scripts/build_egw_integration.py',
        'scripts/build_egw_crossrefs.py',
    ]
    
    for script in scripts:
        script_path = repo_root / script
        all_good &= check(
            script_path.exists(),
            f"Script: {script}"
        )

    # 2. Check JavaScript modules
    print(f"\n{BLUE}2. Checking JavaScript modules...{RESET}")
    js_files = [
        'src/js/egw-crossrefs.js',
        'src/js/egw-integration-example.js',
    ]
    
    for js_file in js_files:
        js_path = repo_root / js_file
        all_good &= check(
            js_path.exists(),
            f"Module: {js_file}"
        )

    # 3. Check CSS
    print(f"\n{BLUE}3. Checking CSS files...{RESET}")
    css_path = repo_root / 'src/css/egw-crossrefs.css'
    all_good &= check(
        css_path.exists(),
        "Stylesheet: src/css/egw-crossrefs.css"
    )

    # 4. Check configuration files
    print(f"\n{BLUE}4. Checking configuration files...{RESET}")
    config_files = {
        'requirements-egw.txt': 'Python dependencies',
        'data/youtube/channels.txt': 'YouTube channels list (should have 450+)',
        'data/youtube/.gitignore': 'Git configuration',
        'setup-egw.sh': 'Setup script',
    }
    
    for config_file, description in config_files.items():
        config_path = repo_root / config_file
        all_good &= check(
            config_path.exists(),
            f"{description}: {config_file}"
        )

    # 5. Check documentation
    print(f"\n{BLUE}5. Checking documentation...{RESET}")
    docs = {
        'docs/egw/QUICKSTART.md': 'Quick start guide',
        'docs/egw/INTEGRATION_SUMMARY.md': 'Integration summary',
        'docs/egw/EGW_INTEGRATION_README.md': 'Complete documentation',
        'docs/egw/GIT_WORKFLOW_TRANSCRIPTS.md': 'Git workflow guide',
        'data/youtube/README.md': 'Transcripts directory guide',
    }
    
    for doc_file, description in docs.items():
        doc_path = repo_root / doc_file
        all_good &= check(
            doc_path.exists(),
            f"{description}: {doc_file}"
        )

    # 6. Check dependencies
    print(f"\n{BLUE}6. Checking Python dependencies...{RESET}")
    
    deps = {
        'youtube_transcript_api': 'YouTube transcript API',
        'yt_dlp': 'YouTube downloader',
    }
    
    deps_ok = True
    for module, description in deps.items():
        try:
            __import__(module)
            check(True, f"Installed: {description} ({module})")
        except ImportError:
            warn(f"Missing: {description} ({module})")
            warn(f"  Install with: pip install {module}")
            deps_ok = False
            all_good = False

    # 7. Check channels file
    print(f"\n{BLUE}7. Checking channels configuration...{RESET}")
    
    channels_path = repo_root / 'data/youtube/channels.txt'
    if channels_path.exists():
        with open(channels_path, 'r', encoding='utf-8') as f:
            channels = [
                line.strip() 
                for line in f 
                if line.strip() and not line.startswith('#') and ' - ' in line
            ]
        
        all_good &= check(
            len(channels) > 400,
            f"Channels configured: {len(channels)} channels found"
        )
        
        if len(channels) > 0:
            info(f"Sample channels: {channels[0][:50]}...")
    else:
        all_good = False
        check(False, "Channels file not found")

    # 8. Summary
    print(f"\n{BLUE}{'='*60}")
    if all_good and deps_ok:
        print(f"{GREEN}✓ All checks passed! Ready to use.{RESET}")
        print(f"{'='*60}{RESET}\n")
        
        print(f"{BLUE}Next steps:{RESET}")
        print(f"1. Install dependencies (if missing):")
        print(f"   {YELLOW}pip install -r requirements-egw.txt{RESET}")
        print(f"\n2. Test download (5 videos):")
        print(f"   {YELLOW}python3 scripts/download_youtube_transcripts.py --limit 5{RESET}")
        print(f"\n3. See docs/egw/QUICKSTART.md for more options")
        print()
        
        return 0
    else:
        print(f"{RED}✗ Some checks failed. See above for details.{RESET}")
        print(f"{'='*60}{RESET}\n")
        
        if not deps_ok:
            print(f"{YELLOW}Install missing dependencies:{RESET}")
            print(f"  {YELLOW}pip install -r requirements-egw.txt{RESET}\n")
        
        return 1

if __name__ == '__main__':
    sys.exit(main())
