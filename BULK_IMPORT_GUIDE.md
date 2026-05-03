# Bulk Import CSV Guide

## Overview
The Bulk Import feature allows you to add multiple people to the system at once using a CSV file. This is useful for onboarding large teams or migrating data from other systems.

## Feature Location
- **Page**: People Management Page
- **Button**: "Bulk Import" (green button in top-right corner, next to "Add Person")

## How to Use

### Step 1: Prepare Your CSV File
Download the sample CSV template by clicking "Download Sample CSV" in the import modal, or create a CSV file with the following structure:

#### Required Columns:
- **firstName**: Person's first name
- **lastName**: Person's last name
- **email**: Valid email address (must be unique)

#### Optional Columns:
- **phone**: Phone number
- **address**: Physical address
- **education**: Educational background
- **portfolioUrl**: URL to portfolio/website (must be valid URL format)
- **status**: Either "Active" or "Inactive" (defaults to "Active")
- **onboardingDate**: Date in YYYY-MM-DD format

### Step 2: CSV Format Example
```csv
firstName,lastName,email,phone,address,education,portfolioUrl,status,onboardingDate
John,Doe,john.doe@example.com,+1234567890,123 Main St,Bachelor's in CS,https://johndoe.com,Active,2024-01-15
Jane,Smith,jane.smith@example.com,+0987654321,456 Oak Ave,Master's in Engineering,https://janesmith.dev,Active,2024-02-01
```

### Step 3: Upload and Import
1. Click the **"Bulk Import"** button on the People page
2. Drag and drop your CSV file onto the upload zone, or click to browse
3. The file must be:
   - CSV format only (.csv extension)
   - Maximum size: 5MB
4. Click **"Upload and Import"**
5. Wait for the processing to complete

### Step 4: Review Results
After import, you'll see:
- **Total Records**: Number of rows in your CSV
- **Successfully Imported**: Number of people added to the system
- **Failed**: Number of rows that had errors

If there are errors, they will be listed with:
- Row number in the CSV
- Error message explaining what went wrong
- The data from that row for easy reference

## Validation Rules

### Email Validation:
- Must be valid email format (name@domain.com)
- Must be unique (not already in the system)

### Status Validation:
- Only "Active" or "Inactive" are allowed
- Case-sensitive
- Defaults to "Active" if not provided

### Date Validation:
- Must be in YYYY-MM-DD format
- Example: 2024-01-15

### URL Validation:
- Must be a valid URL format
- Must include protocol (http:// or https://)
- Example: https://example.com

## Common Errors and Solutions

| Error | Cause | Solution |
|-------|-------|----------|
| "Email is required" | Email column is empty | Add a valid email address |
| "Email already exists" | Email is already in database | Use a different email or update existing person |
| "Invalid email format" | Email doesn't match pattern | Use format: name@domain.com |
| "Invalid status value" | Status is not "Active" or "Inactive" | Use exactly "Active" or "Inactive" |
| "Invalid date format" | Date is not YYYY-MM-DD | Use format: 2024-01-15 |
| "Invalid portfolio URL" | URL is malformed | Include http:// or https:// |
| "Required columns missing" | CSV doesn't have firstName, lastName, email | Add all required columns |

## Sample CSV Files

### Minimal Example (Required Fields Only):
```csv
firstName,lastName,email
Alice,Johnson,alice.johnson@example.com
Bob,Williams,bob.williams@example.com
Charlie,Brown,charlie.brown@example.com
```

### Complete Example (All Fields):
```csv
firstName,lastName,email,phone,address,education,portfolioUrl,status,onboardingDate
David,Miller,david.miller@example.com,+1234567890,789 Elm St,Bachelor's in IT,https://davidmiller.dev,Active,2024-01-10
Emma,Davis,emma.davis@example.com,+0987654321,321 Pine Rd,Master's in CS,https://emmadavis.com,Active,2024-01-20
Frank,Garcia,frank.garcia@example.com,+5551234567,654 Maple Dr,PhD in Engineering,,Inactive,2023-12-01
```

## Technical Details

### API Endpoint:
- **URL**: `POST /api/v1/persons/bulk-import`
- **Authentication**: Required (Bearer token)
- **Authorization**: Admin or Manager role required
- **Content-Type**: multipart/form-data
- **File Parameter**: `file`

### Response Format:
```json
{
  "success": true,
  "message": "Bulk import completed",
  "data": {
    "total": 10,
    "successful": 8,
    "failed": 2,
    "imported": [
      { "firstName": "John", "lastName": "Doe", "email": "john.doe@example.com" }
    ],
    "errors": [
      {
        "row": 5,
        "message": "Email already exists in the database",
        "data": { "firstName": "Jane", "lastName": "Smith", "email": "jane@example.com" }
      }
    ]
  }
}
```

### File Processing:
1. File is uploaded to temporary storage (`Backend/uploads/csv/`)
2. CSV is parsed and validated row by row
3. Each successful row is inserted into the database
4. Errors are collected for failed rows
5. Temporary file is deleted after processing
6. Results are returned with detailed success/failure information

## Best Practices

1. **Test with Small Files First**: Try importing 5-10 records before doing a large import
2. **Validate Data**: Review your CSV for errors before uploading
3. **Unique Emails**: Ensure all email addresses are unique
4. **Use Sample Template**: Download the sample CSV to ensure correct format
5. **Check Results**: Always review the import results for any failed rows
6. **Fix and Re-import**: If some rows fail, fix the errors and import again

## Permissions
- **Required Role**: Admin or Manager
- **Regular Users**: Cannot access bulk import feature

## File Size Limits
- **Maximum File Size**: 5MB
- **Recommended**: Keep imports under 1000 rows for optimal performance

## Troubleshooting

**Problem**: "File is not a CSV"
- **Solution**: Ensure file has .csv extension and is comma-separated values format

**Problem**: "File is too large"
- **Solution**: Split your CSV into smaller files (under 5MB each)

**Problem**: "Missing required columns"
- **Solution**: Ensure your CSV has firstName, lastName, and email columns

**Problem**: "All imports failed"
- **Solution**: Check that your CSV format matches the template exactly

**Problem**: Import modal won't close
- **Solution**: Review the errors, fix your CSV, and try again or click Cancel

## Support
For additional help or to report issues, please contact your system administrator.
