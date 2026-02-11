# GitHub Setup & Push Commands

## Step 1: Stage All Changes

```bash
# Add all modified and new files
git add .

# Verify what will be committed
git status
```

## Step 2: Commit Changes

```bash
# Commit with a professional message
git commit -m "feat: Production-grade URL shortener with Redis caching, analytics, and Docker support

- Implemented hybrid Redis-MongoDB architecture for low-latency redirects
- Added comprehensive analytics tracking with MongoDB aggregation
- Integrated rate limiting, security headers, and abuse prevention
- Added background jobs for URL expiration and cleanup
- Implemented Winston logging with file rotation
- Added Swagger API documentation
- Created Docker and Docker Compose configuration
- Added system design and workflow documentation
- Normalized analytics into separate Click collection
- Optimized database indexes for performance"
```

## Step 3: Create GitHub Repository (if not exists)

### Option A: Create via GitHub Website
1. Go to https://github.com/new
2. Repository name: `url-shortener` (or your preferred name)
3. Description: `Production-grade URL shortener API with Redis caching, analytics tracking, and Docker support`
4. Choose Public or Private
5. **DO NOT** initialize with README, .gitignore, or license (we already have these)
6. Click "Create repository"

### Option B: Create via GitHub CLI (if installed)
```bash
gh repo create url-shortener --public --description "Production-grade URL shortener API with Redis caching, analytics tracking, and Docker support"
```

## Step 4: Add Remote Repository

```bash
# Replace YOUR_USERNAME with your GitHub username
git remote add origin https://github.com/YOUR_USERNAME/url-shortener.git

# Or if using SSH:
# git remote add origin git@github.com:YOUR_USERNAME/url-shortener.git

# Verify remote was added
git remote -v
```

## Step 5: Push to GitHub

```bash
# Push to main/master branch
git branch -M main
git push -u origin main

# If your default branch is 'master':
# git push -u origin master
```

## Step 6: Verify Push

1. Go to your GitHub repository: `https://github.com/YOUR_USERNAME/url-shortener`
2. Verify all files are present
3. Check that README.md, SYSTEM_DESIGN.md, and WORKFLOW.md are visible

## Quick Command Summary

```bash
# Complete workflow (replace YOUR_USERNAME)
git add .
git commit -m "feat: Production-grade URL shortener with Redis caching, analytics, and Docker support"
git remote add origin https://github.com/YOUR_USERNAME/url-shortener.git
git branch -M main
git push -u origin main
```

## Troubleshooting

### If remote already exists:
```bash
# Remove existing remote
git remote remove origin

# Add new remote
git remote add origin https://github.com/YOUR_USERNAME/url-shortener.git
```

### If you need to force push (use with caution):
```bash
git push -u origin main --force
```

### If authentication fails:
- Use Personal Access Token instead of password
- Or set up SSH keys: https://docs.github.com/en/authentication/connecting-to-github-with-ssh
