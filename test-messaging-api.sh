#!/bin/bash

# Test Messaging API Endpoints
# This script tests all the messaging endpoints with a real authenticated user

BASE_URL="http://localhost:3001/api/v1"

# Use the admin user token (you'll need to get this by logging in first)
# For now, we'll show the curl commands needed

echo "================================"
echo "Messaging API Endpoints Test"
echo "================================"
echo ""

# Step 1: Login to get a token
echo "Step 1: Login as admin and get token..."
echo "curl -X POST $BASE_URL/auth/login \\"
echo "  -H 'Content-Type: application/json' \\"
echo "  -d '{\"email\":\"admin@urutihub.com\",\"password\":\"YourPassword\"}'"
echo ""

# Step 2: Send a message
echo "Step 2: Send a message..."
echo "curl -X POST $BASE_URL/messages/send \\"
echo "  -H 'Content-Type: application/json' \\"
echo "  -H 'Authorization: Bearer YOUR_TOKEN' \\"
echo "  -d '{\"recipientId\":\"RECIPIENT_USER_ID\",\"content\":\"Hello, this is a test message!\"}'"
echo ""

# Step 3: Get all conversations
echo "Step 3: Get all conversations..."
echo "curl -X GET $BASE_URL/messages/conversations \\"
echo "  -H 'Authorization: Bearer YOUR_TOKEN'"
echo ""

# Step 4: Get messages with a specific user
echo "Step 4: Get messages with a specific user..."
echo "curl -X GET '$BASE_URL/messages/{otherId}?limit=50&offset=0' \\"
echo "  -H 'Authorization: Bearer YOUR_TOKEN'"
echo ""

# Step 5: Get unread message count
echo "Step 5: Get unread message count..."
echo "curl -X GET $BASE_URL/messages/unread/count \\"
echo "  -H 'Authorization: Bearer YOUR_TOKEN'"
echo ""

# Step 6: Delete a message
echo "Step 6: Delete a message..."
echo "curl -X DELETE $BASE_URL/messages/{messageId} \\"
echo "  -H 'Authorization: Bearer YOUR_TOKEN'"
echo ""

echo "================================"
echo "Replace tokens and IDs with actual values from your database"
echo "================================"
