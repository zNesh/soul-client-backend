require('dotenv').config();

const express = require('express');
const cors = require('cors');
const axios = require('axios');
const { createClient } = require('@supabase/supabase-js');

const app = express();

app.use(cors());
app.use(express.json());

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_ANON_KEY
);

const ACCESS_ROLES = process.env.ACCESS_ROLES.split(',');

app.get('/', (req, res) => {
  res.send(`
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>Soul Client</title>
  <style>
    *{margin:0;padding:0;box-sizing:border-box;font-family:Arial,sans-serif;}
    body{
      height:100vh;
      display:flex;
      align-items:center;
      justify-content:center;
      background:radial-gradient(circle at top,#1f1f1f 0%,#080808 45%,#000 100%);
      color:white;
    }
    .card{
      width:420px;
      padding:40px;
      border-radius:28px;
      background:rgba(255,255,255,0.06);
      border:1px solid rgba(255,255,255,0.1);
      backdrop-filter:blur(20px);
      box-shadow:0 0 40px rgba(255,255,255,0.08);
      text-align:center;
    }
    .logo{font-size:42px;font-weight:bold;margin-bottom:12px;}
    .desc{opacity:.7;margin-bottom:30px;}
    .btn{
      width:100%;
      padding:15px;
      border:none;
      border-radius:16px;
      background:white;
      color:black;
      font-size:16px;
      font-weight:bold;
      cursor:pointer;
    }
    .by{margin-top:25px;opacity:.5;font-size:13px;}
  </style>
</head>
<body>
  <div class="card">
    <div class="logo">Soul Client</div>
    <div class="desc">Launcher exclusivo para boosters e membros autorizados.</div>
    <button class="btn" onclick="window.location.href='/login'">Entrar com Discord</button>
    <div class="by">by zNesh</div>
  </div>
</body>
</html>
  `);
});

app.get('/login', (req, res) => {
  const redirect =
    `https://discord.com/api/oauth2/authorize?client_id=${process.env.DISCORD_CLIENT_ID}` +
    `&response_type=code` +
    `&redirect_uri=${encodeURIComponent(process.env.DISCORD_REDIRECT_URI)}` +
    `&scope=identify guilds guilds.members.read`;

  res.redirect(redirect);
});

app.get('/callback', async (req, res) => {
  const code = req.query.code;

  try {
    const tokenResponse = await axios.post(
      'https://discord.com/api/oauth2/token',
      new URLSearchParams({
        client_id: process.env.DISCORD_CLIENT_ID,
        client_secret: process.env.DISCORD_CLIENT_SECRET,
        grant_type: 'authorization_code',
        code,
        redirect_uri: process.env.DISCORD_REDIRECT_URI
      }),
      {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded'
        }
      }
    );

    const accessToken = tokenResponse.data.access_token;

    const userResponse = await axios.get(
      'https://discord.com/api/users/@me',
      {
        headers: {
          Authorization: `Bearer ${accessToken}`
        }
      }
    );

    const memberResponse = await axios.get(
      `https://discord.com/api/users/@me/guilds/${process.env.DISCORD_GUILD_ID}/member`,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`
        }
      }
    );

    const user = userResponse.data;
    const member = memberResponse.data;

    const hasBoost = !!member.premium_since;
    const roleIds = member.roles || [];

    let hasAccessRole = false;

    for (const role of roleIds) {
      if (ACCESS_ROLES.includes(role)) {
        hasAccessRole = true;
      }
    }

    const allowed = hasBoost || hasAccessRole;

    await supabase.from('users').upsert({
      discord_id: user.id,
      username: user.username,
      avatar: user.avatar,
      is_booster: hasBoost,
      has_client_access: hasAccessRole,
      premium_since: member.premium_since || null,
      role_name: hasAccessRole ? 'ACCESS' : 'NONE',
      last_check: new Date().toISOString()
    });

    if (allowed) {
      res.send(`
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>Soul Client</title>
  <style>
    *{margin:0;padding:0;box-sizing:border-box;font-family:Arial,sans-serif;}
    body{
      height:100vh;
      display:flex;
      align-items:center;
      justify-content:center;
      background:radial-gradient(circle at top,#1f1f1f 0%,#080808 45%,#000 100%);
      color:white;
    }
    .card{
      width:430px;
      padding:42px;
      border-radius:30px;
      background:rgba(255,255,255,0.06);
      border:1px solid rgba(255,255,255,0.1);
      backdrop-filter:blur(22px);
      box-shadow:0 0 40px rgba(255,255,255,0.08);
      text-align:center;
    }
    img{
      width:110px;
      height:110px;
      border-radius:50%;
      margin-bottom:20px;
      object-fit:cover;
      border:3px solid rgba(255,255,255,0.2);
    }
    h1{font-size:34px;margin-bottom:10px;}
    p{opacity:.7;}
    .status{
      margin-top:22px;
      padding:14px;
      border-radius:16px;
      background:rgba(0,255,120,0.12);
      color:#72ff9f;
      font-weight:bold;
    }
    .by{margin-top:25px;opacity:.5;font-size:13px;}
  </style>
</head>
<body>
  <div class="card">
    <img src="https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=256">
    <h1>Soul Client</h1>
    <p>Bem-vindo, ${user.username}</p>
    <div class="status">Acesso liberado ✅</div>
    <div class="by">Volte para o launcher</div>

    <script>
      setTimeout(() => {
        window.location.href = "soulclient://login-success?discord_id=${user.id}";
      }, 1200);
    </script>
  </div>
</body>
</html>
      `);
    } else {
      res.send(`
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>Soul Client</title>
  <style>
    *{margin:0;padding:0;box-sizing:border-box;font-family:Arial,sans-serif;}
    body{
      height:100vh;
      display:flex;
      align-items:center;
      justify-content:center;
      background:radial-gradient(circle at top,#1f1f1f 0%,#080808 45%,#000 100%);
      color:white;
    }
    .card{
      width:430px;
      padding:42px;
      border-radius:30px;
      background:rgba(255,255,255,0.06);
      border:1px solid rgba(255,255,255,0.1);
      backdrop-filter:blur(22px);
      box-shadow:0 0 40px rgba(255,255,255,0.08);
      text-align:center;
    }
    h1{font-size:34px;margin-bottom:10px;}
    p{opacity:.7;}
    .status{
      margin-top:22px;
      padding:14px;
      border-radius:16px;
      background:rgba(255,0,80,0.12);
      color:#ff6b8d;
      font-weight:bold;
    }
    .by{margin-top:25px;opacity:.5;font-size:13px;}
  </style>
</head>
<body>
  <div class="card">
    <h1>Soul Client</h1>
    <p>Você não possui acesso.</p>
    <div class="status">Acesso negado ❌</div>
    <div class="by">Boost ou cargo necessário</div>
  </div>
</body>
</html>
      `);
    }
  } catch (err) {
    console.log(err.response?.data || err);
    res.send('Erro no login.');
  }
});

app.get('/api/user/:discordId', async (req, res) => {
  const { discordId } = req.params;

  const { data, error } = await supabase
    .from('users')
    .select('*')
    .eq('discord_id', discordId)
    .single();

  if (error || !data) {
    return res.json({ logged: false });
  }

  res.json({
    logged: true,
    discord_id: data.discord_id,
    username: data.username,
    avatar: data.avatar,
    is_booster: data.is_booster,
    has_client_access: data.has_client_access
  });
});

app.listen(process.env.PORT, () => {
  console.log(`Backend rodando na porta ${process.env.PORT}`);
});