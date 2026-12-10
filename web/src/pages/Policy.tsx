import { PageTitle } from "@/components/common";
import { useLocale } from "@/lib/locale";
export function Policy({ kind }: { kind: "privacy" | "terms" }) {
  const { t } = useLocale();
  const privacy = kind === "privacy";
  const content = privacy
    ? [
        [
          t("校园身份", "University identity"),
          t(
            "平台使用你所选择学校的 OIDC 服务登录。我们保存学校、身份提供方和账号标识，以便你再次登录时找到同一个账号。经学校授权返回的真实姓名保存在私有身份记录中。",
            "We use your selected university’s OIDC service for sign-in. We store your institution, identity provider and account identifier so that later sign-ins reach the same account. A real name released by your university is stored in your private identity record.",
          ),
        ],
        [
          t("公开资料与赛事", "Public profile and listings"),
          t(
            "已发布赛事显示你的用户名和显示名称。学校默认隐藏，你可以在个人资料中调整。关注列表和个人日历仅对本人可见。公开赛事文字和来源可被访客及分享服务读取。",
            "Published listings display your username and display name. Your university is hidden by default and its visibility is controlled in Profile. Your follows and personal calendar are private. Visitors and link preview services can read public listing content and sources.",
          ),
        ],
        [
          t("会话与浏览偏好", "Sessions and preferences"),
          t(
            "登录使用会话 Cookie。安全设置显示各会话的浏览器标识和创建时间，你可以随时撤销。语言和主题偏好保存在浏览器本地。",
            "Sign-in uses a session cookie. Security shows each session’s browser identifier and creation time and lets you revoke access. Language and theme preferences are stored in your browser.",
          ),
        ],
      ]
    : [
        [
          t("使用平台", "Using the directory"),
          t(
            "你可以浏览公开赛事，使用本人校园账号关注或发布。请提供真实、准确的赛事名称、主办方、赛期和来源，并在公告变化时更新。",
            "You may browse public competitions and use your own university account to follow or publish listings. Provide accurate titles, organizers, dates and sources, and update listings when announcements change.",
          ),
        ],
        [
          t("内容与署名", "Content and attribution"),
          t(
            "仅发布有权分享的内容。尊重他人隐私和著作权，勿冒用主办方身份。作者可撤回本人赛事，管理人员可下架不当内容。",
            "Publish content you have permission to share. Respect privacy and copyright and identify organizers accurately. Authors may withdraw their listings and administrators may remove inappropriate material.",
          ),
        ],
        [
          t("报名与参与", "Registration and participation"),
          t(
            "注册、资格和赛程以主办方的正式公告为准。使用赛事来源和报名链接核对信息，前往主办方页面报名。",
            "Registration, eligibility and scheduling are governed by the organizer’s official notices. Check the source and registration links before applying on the organizer’s website.",
          ),
        ],
      ];
  return (
    <div className="page policy">
      <PageTitle
        title={privacy ? t("隐私说明", "Privacy policy") : t("服务条款", "Terms of use")}
        description={t("v0.1.0 草案", "v0.1.0 draft")}
      />
      {content.map(([heading, body]) => (
        <section key={heading}>
          <h2>{heading}</h2>
          <p>{body}</p>
        </section>
      ))}
    </div>
  );
}
