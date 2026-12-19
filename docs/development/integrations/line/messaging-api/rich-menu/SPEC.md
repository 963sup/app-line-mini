# Rich Menu

Official reference: [Rich menus overview](https://developers.line.biz/en/docs/messaging-api/rich-menus-overview/). A Rich Menu is an official-account chat surface with an image, tappable areas and a chat bar. It is not a group menu or a Flex Message, and is unavailable on desktop LINE. Each area uses a supported action; URI opens a destination and Rich Menu Switch changes menus through aliases. Do not interpret a switch as a business command.

Use the [existing implementation and publishing guide](../../../../../../src/infrastructure/integrations/line/messaging/rich-menu/README.md) and [product design](../../../../../design/line/rich-menu.md). Select the application entry using [LINE SPEC](../../SPEC.md#application-entries). Keep publication, target Channel and readback separate from rendering; no publication without authorization.
