#!/bin/bash

# --- Breathe App Firebase Deployment Script ---

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
NC='\033[0m'

echo -e "${BLUE}🚀 Starting deployment process for Breathe App...${NC}"

# Check for Project ID in .firebaserc
PROJECT_ID=$(grep -o '"default": "[^"]*' .firebaserc | cut -d'"' -f4)

if [ "$PROJECT_ID" == "YOUR_PROJECT_ID_HERE" ] || [ -z "$PROJECT_ID" ]; then
    echo -e "❌ Error: Project ID not set in .firebaserc"
    echo -e "Please replace 'YOUR_PROJECT_ID_HERE' in .firebaserc with your actual Firebase Project ID."
    exit 1
fi

# Check for Firebase CLI
if ! command -v firebase &> /dev/null; then
    echo -e "${BLUE}📦 Firebase CLI not found. Attempting to install firebase-tools...${NC}"
    npm install -g firebase-tools
fi

# Login (optional, will skip if already logged in)
echo -e "${BLUE}🔑 Authenticating with Firebase...${NC}"
firebase login

# Deployment
echo -e "${BLUE}📤 Deploying to Firebase Hosting (Project: $PROJECT_ID)...${NC}"
firebase deploy --only hosting

if [ $? -eq 0 ]; then
    echo -e "${GREEN}✅ Deployment successful!${NC}"
    echo -e "Your app is live at: https://$PROJECT_ID.web.app"
else
    echo -e "❌ Deployment failed. Please check the logs above."
fi
