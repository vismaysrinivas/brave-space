# Policy AI configuration
The hosted site remains private. The policy assistant works without OpenAI.
To activate the optional OpenAI mode, the site owner must set the server-side secret
`OPENAI_API_KEY` and set `POLICY_AI_ENABLED=true` in production, then deploy.
Use a project-scoped API key and set a budget in the provider account. Never put the
key in this repository, a browser file, a public link, or chat.
`config/policy-ai.json` contains non-secret defaults and a shared hourly request cap.
Only approved public-policy notes and a fixed question type are sent to the model.
Student reports, school nicknames, and usage logs are not sent. The local HTML copy
does not include the hosted endpoint and retains its existing options.
