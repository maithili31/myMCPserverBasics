import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { google } from "googleapis";
import dotenv from "dotenv";
import process from "node:process";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

dotenv.config({
    path: path.join(__dirname, ".env"),
});

const server = new McpServer({
    name: "Maithili's Calendar",
    version: "1.0.0",
});

async function authorize() {
    const credentials = JSON.parse(
        fs.readFileSync(
            path.join(__dirname, "credentials.json")
        )
    );

    const token = JSON.parse(
        fs.readFileSync(
            path.join(__dirname, "token.json")
        )
    );

    const { client_secret, client_id, redirect_uris } =
        credentials.installed;

    const oAuth2Client = new google.auth.OAuth2(
        client_id,
        client_secret,
        redirect_uris[0]
    );

    oAuth2Client.setCredentials(token);

    return oAuth2Client;
}

async function getMyCalendarDataByDate(date) {
    try {
        const auth = await authorize();

        const calendar = google.calendar({
            version: "v3",
            auth,
        });

        const start = new Date(date);
        start.setUTCHours(0, 0, 0, 0);

        const end = new Date(start);
        end.setUTCDate(end.getUTCDate() + 1);

        const res = await calendar.events.list({
            calendarId: "primary",
            timeMin: start.toISOString(),
            timeMax: end.toISOString(),
            maxResults: 10,
            singleEvents: true,
            orderBy: "startTime",
        });

        const events = res.data.items || [];

        const meetings = events.map((event) => {
            const start =
                event.start?.dateTime ||
                event.start?.date;

            return `${event.summary} at ${start}`;
        });

        return {
            meetings,
        };
    } catch (err) {
        return {
            error:
                err instanceof Error
                    ? err.message
                    : String(err),
        };
    }
}

async function getUnreadEmails() {
    try {
        const auth = await authorize();

        const gmail = google.gmail({
            version: "v1",
            auth,
        });

        const res = await gmail.users.messages.list({
            userId: "me",
            q: "is:unread",
            maxResults: 10,
        });

        const messages = res.data.messages || [];

        const emailData = [];

        for (const msg of messages) {
            const details =
                await gmail.users.messages.get({
                    userId: "me",
                    id: msg.id,
                });

            const headers =
                details.data.payload?.headers || [];

            const subject =
                headers.find(
                    (h) => h.name === "Subject"
                )?.value || "No Subject";

            const from =
                headers.find(
                    (h) => h.name === "From"
                )?.value || "Unknown";

            emailData.push({
                from,
                subject,
            });
        }

        return emailData;
    } catch (err) {
        return {
            error:
                err instanceof Error
                    ? err.message
                    : String(err),
        };
    }
}

server.tool(
    "getMyCalendarDataByDate",
    {
        date: z.string().refine(
            (val) => !isNaN(Date.parse(val)),
            {
                message:
                    "Invalid date format",
            }
        ),
    },
    async ({ date }) => {
        return {
            content: [
                {
                    type: "text",
                    text: JSON.stringify(
                        await getMyCalendarDataByDate(date)
                    ),
                },
            ],
        };
    }
);

server.tool(
    "getUnreadEmails",
    {},
    async () => {
        return {
            content: [
                {
                    type: "text",
                    text: JSON.stringify(
                        await getUnreadEmails(),
                        null,
                        2
                    ),
                },
            ],
        };
    }
);


async function init() {
    const transport = new StdioServerTransport();
    await server.connect(transport);
}

init();