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

let lastLoggedUser = null;

app.get('/', (req, res) => {
  res.send('Soul Client Backend Online');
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

    lastLoggedUser = {
      id: user.id,
      username: user.username,
      avatar: user.avatar,
      access: allowed
    };

    res.send(`
<!DOCTYPE html>
<html lang="pt-BR">
<head>

<meta charset="UTF-8">
<title>Soul Tools</title>

<style>

*{
margin:0;
padding:0;
box-sizing:border-box;
font-family:Arial,sans-serif;
}

body{
height:100vh;
display:flex;
align-items:center;
justify-content:center;
background:
radial-gradient(circle at top,#1a1a1a 0%,#090909 45%,#000 100%);
overflow:hidden;
color:white;
}

body::before{
content:'';
position:absolute;
width:500px;
height:500px;
background:rgba(255,255,255,0.03);
filter:blur(120px);
border-radius:50%;
top:-100px;
left:-100px;
animation:float 6s ease-in-out infinite;
}

body::after{
content:'';
position:absolute;
width:400px;
height:400px;
background:rgba(255,255,255,0.03);
filter:blur(120px);
border-radius:50%;
bottom:-120px;
right:-120px;
animation:float2 7s ease-in-out infinite;
}

@keyframes float{
0%{transform:translateY(0px);}
50%{transform:translateY(30px);}
100%{transform:translateY(0px);}
}

@keyframes float2{
0%{transform:translateY(0px);}
50%{transform:translateY(-30px);}
100%{transform:translateY(0px);}
}

.card{
position:relative;
z-index:2;
width:420px;
padding:40px;
border-radius:32px;
background:rgba(255,255,255,0.05);
backdrop-filter:blur(25px);
border:1px solid rgba(255,255,255,0.08);
box-shadow:0 0 45px rgba(255,255,255,0.06);
text-align:center;
animation:fade .6s ease;
}

@keyframes fade{
from{
opacity:0;
transform:translateY(15px);
}
to{
opacity:1;
transform:translateY(0px);
}
}

.avatar{
width:115px;
height:115px;
border-radius:50%;
object-fit:cover;
margin-bottom:20px;
border:3px solid rgba(255,255,255,0.15);
box-shadow:0 0 25px rgba(255,255,255,0.08);
}

h1{
font-size:42px;
margin-bottom:8px;
}

.user{
opacity:.7;
font-size:18px;
margin-bottom:25px;
}

.status{
padding:15px;
border-radius:18px;
font-size:17px;
font-weight:bold;
background:${allowed ? 'rgba(0,255,120,0.12)' : 'rgba(255,0,80,0.12)'};
color:${allowed ? '#74ffae' : '#ff6b8d'};
}

.small{
margin-top:22px;
opacity:.55;
font-size:13px;
}

</style>

</head>

<body>

<div class="card">

<img
class="avatar"
src="https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=256"
/>

<h1>Soul Tools</h1>

<div class="user">
Bem-vindo, ${user.username}
</div>

<div class="status">
${allowed ? 'Logado com sucesso ✅' : 'Você não possui acesso ❌'}
</div>

<div class="small">
Voltando para o launcher...
</div>

</div>

<script>

setTimeout(() => {
window.close();
}, 2000);

</script>

</body>
</html>
    `);

  } catch (err) {

    console.log(err.response?.data || err);

    res.send('Erro no login.');

  }

});

app.get('/user', (req, res) => {

  if (!lastLoggedUser) {
    return res.json({
      logged: false
    });
  }

  res.json({
    logged: true,
    user: lastLoggedUser
  });

});

app.listen(process.env.PORT, () => {

  console.log(
    \`Backend rodando na porta \${process.env.PORT}\`
  );

});