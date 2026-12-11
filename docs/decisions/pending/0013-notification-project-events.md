# 0013 哪些 Project 事件值得通知哪些人？

**現行做法**　現行指派及關閉通知取自 Repository；個人 Thread 與訂閱由 Notification 持有。

**待決事項**　選定第一個需要通知的 Project 事件、需要採取行動的收件者，以及適用的訂閱與通知量政策。

**定案依據**　請事件擁有者與收件者用同一事件重送、派送前失權兩個案例，確認接收資格與顯示內容。

## 裁決案例：一個事件，兩次派送嘗試

先指名一項已成立的 Project 變更，列出哪些人因何種訂閱或資格應收到通知。同一事件重送時，如何辨識同一收件者的同一筆通知？若第一次派送前或通知入匣後才撤權，分別寫出待送工作、收件匣文字與來源連結的預期結果。

## GitHub Notifications 的分工

Project 持有其已提交的規劃事實及穩定事件識別。Notification 持有訂閱、收件理由、Thread、閱覽和派送狀態。依參與、明示訂閱或具名指派選出候選收件者，再按當前資格查來源。關聯 Issue 時同時查其來源讀權；Project 管理資格或已入匣狀態不會取得 Issue 讀權。去重以來源事件和收件者為基礎，派送前及開啟時各重驗。待確認的是哪個已存在的 Project 事件有需採取行動的收件者，以及該事件對訂閱與通知量的產品規則。[GitHub Notifications](https://docs.github.com/en/subscriptions-and-notifications/concepts/about-notifications) · [GitHub Subscriptions](https://docs.github.com/en/subscriptions-and-notifications/how-tos/managing-subscriptions-for-activity-on-github/viewing-your-subscriptions)

[來源章程](../../../src/contexts/notification/CONTEXT.md) · [操作與驗收](../../../src/contexts/notification/ports.md) · [決策索引](../README.md)
