# LINE interaction specification

Separate platform capabilities from implemented product behavior. Check the [Messaging API reference](https://developers.line.biz/en/reference/messaging-api/), [LIFF reference](https://developers.line.biz/en/reference/liff/) and [MINI App guide](https://developers.line.biz/en/docs/line-mini-app/) for the applicable Channel, client and API restrictions. The [source operation authority](../../../architecture/adr/0002-line-operation-authority.md) determines business behavior.

## Interaction vocabulary

| Dimension           | Values or examples                                                                                                    |
| ------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Chat context        | 1:1, group, multi-person chat                                                                                         |
| Incoming event      | Message, Postback, Follow, Unfollow, Join, Leave                                                                      |
| Message format      | Text, Flex, Template, Image, Location                                                                                 |
| Interactive surface | Rich Menu, Quick Reply, Flex button                                                                                   |
| Action              | Message, Postback, URI, Datetime Picker, Rich Menu Switch, Clipboard, Camera, Camera Roll, Location (where supported) |
| Delivery            | Reply, Push, Multicast, Narrowcast, Broadcast (recipient restrictions apply)                                          |
| Application entry   | miniApp, full, tall, compact                                                                                          |
| Identity            | LINE user ID, Channel, Provider, Firebase UID                                                                         |
| Business operation  | Named source Command or Query                                                                                         |

## Capability selection

| Capability         | 1:1 chat                                       | Group chat                                     | Application                           |
| ------------------ | ---------------------------------------------- | ---------------------------------------------- | ------------------------------------- |
| Text command       | Message event                                  | Message event; apply group mention contract    | Named UI operation instead            |
| Postback           | Supported surface                              | Supported surface; product coverage varies     | Not a direct UI operation             |
| Flex / Quick Reply | Message presentation                           | Message presentation                           | Applicable SDK sharing or sending     |
| Rich Menu          | Official-account menu                          | Not a group menu                               | URI destination                       |
| Reply / Push       | Eligible chat recipient                        | Eligible group recipient                       | Backend delivery, not UI return value |
| Form / location    | URI to application or supported message action | URI to application or supported message action | Form and device permission flow       |

Quick Reply supports up to 13 buttons on supported mobile clients; camera, camera roll and location actions are Quick Reply-specific. Group replies and pushes are visible to all chat members. Multicast targets user IDs, not groups or rooms. See [Quick Reply](https://developers.line.biz/en/docs/messaging-api/using-quick-reply/) and [Group chats](https://developers.line.biz/en/docs/messaging-api/group-chats/). These are platform categories, not an activation list. Group check-in Postback remains pending; follow the [group interaction contract](../../../design/line/group-binding-and-capabilities.md) and [current entry points](README.md#line-操作入口).

## Application entries

The four application entries are presentation choices for the same business operations. When designing LINE flows, Rich Menu URIs, Flex Message links, notifications, or shortcuts, select an entry according to the interaction context rather than always defaulting to the MINI App.

| Entry     | Interaction purpose                              |
| --------- | ------------------------------------------------ |
| `miniApp` | Primary MINI App service and complete workspace  |
| `full`    | Full-screen LIFF workspace and complex workflows |
| `tall`    | Focused tasks, forms, and data entry             |
| `compact` | Short confirmations and quick actions            |

These are selection guidelines, not fixed action-to-entry mappings. All entries share source use cases and business authorization rules; the entry or window size grants no additional permission. Respect the [official LIFF opening and closing behavior](https://developers.line.biz/en/docs/liff/developing-liff-apps/) and verify the actual window and destination on a device.

Configuration authority: [line.ts](../../../../src/environments/environment-line.config.ts). Use the existing URL builder and [endpoint configuration](README.md#公開入口與動態路由); do not duplicate IDs.
