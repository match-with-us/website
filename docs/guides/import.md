# Add and publish competitions

## Work in the browser

Sign in through your university, complete your profile and open **Publish**. Enter any known facts and save the competition as unpublished. It appears under **My publications** with the unpublished filter. It stays there until you publish or delete it. Open the same listing to continue on a second device.

Before publication, provide a title, organizer, summary, discipline and competition type. Add the registration link separately. Sources are optional. A source can be a public HTTP(S) URL, a citation such as a notice title and issuing body, or both. Readers can see when no source was supplied.

- Give each region or round a separate entry. Type a hashtag such as `#ExampleCup2026` and reuse a suggestion to connect entries. Choose up to ten tags of up to 40 characters each. Click a tag to filter the directory. Follow each competition you want on your calendar.
- Enter known registration and competition times in the displayed time zone. Midnight is the initial time. Change it when a notice gives a specific hour. Unknown boundaries can stay blank. Select the current status if prompted. The site calculates it automatically once the schedule is complete.
- Put school-specific deadlines in public notes with the school name. Keep phone numbers, private group links and personal information out of public content.

## Import with a connected assistant

1. Open **Import with AI** on the creation page and copy the remote MCP server URL. On a deployment at `https://matchwith.us` it is `https://matchwith.us/mcp`.
2. Add the server in a client with remote MCP, OAuth and dynamic client registration. For [Claude custom connectors](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp), choose OAuth and automatic registration (DCR). [Custom connections in ChatGPT](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt) depend on plan and workspace permissions.
3. Sign in on your own site's domain. Check the account and return address. The assistant supplies its own name. Approving grants permission to create unpublished competitions. You never need to paste a password, cookie or token into chat.
4. Copy the suggested instructions from the site or use the example below. Send the notice to your assistant. Remove personal information first. The external provider processes what you share.
5. Open each returned edit link. Review the dates, evidence, tags and possible matches. Correct any mistakes and publish individually. Private review notes are removed when you publish.

> Check this notice and the organizer's attachments. Ask me about conflicts. Leave missing details empty. Save each round in Match with Us as an unpublished competition with a shared hashtag. Send me the edit links.

Website access, image understanding and PDF support depend on the assistant. If a WeChat article is blocked, provide a screenshot or paste the relevant text. The website does not fetch the material. A single request can save up to ten entries. Find them in your own listings even if the chat closes.

## Control access

**Settings → Security** lists authorized assistants. Revoke access to stop further imports through a connection. Existing competitions remain in your account.

To remove a listing, open it from **My publications**. Only the author can perform these actions.

- **Unpublish** hides the listing and preserves its link and follows. Publishing again restores visibility unless a moderator has hidden it.
- **Delete competition** is available on every unpublished listing, including previously public ones. Confirming permanently removes the entry and all follows. The old link stops working. A retry of the original import cannot restore it. Deleting a listing does not remove messages from the external chat.

If a review link returns a missing page, sign in with the account that approved the connection and check your listings. A copied link does not grant access. If the connector is unavailable, ask the operator to [verify MCP](deployment.md#remote-mcp) or continue in the regular editor.
