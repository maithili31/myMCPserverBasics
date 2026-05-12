import { authenticate } from "@google-cloud/local-auth";

const auth = await authenticate({
    scopes: [
        "https://www.googleapis.com/auth/calendar.readonly",
        "https://www.googleapis.com/auth/gmail.readonly",
    ],
    keyfilePath: "./credentials.json",
});

console.log("Authentication successful");
console.log(auth.credentials);