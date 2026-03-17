const dotenv = require("dotenv");
dotenv.config();

const jsonServer = require("json-server");
const cookieParser = require("cookie-parser");
const jwt = require("jsonwebtoken");
const fs = require("fs");

const server = jsonServer.create();
const router = jsonServer.router("db.json");
const middlewares = jsonServer.defaults();

const ACCESS_SECRET = process.env.ACCESS_SECRET;
const REFRESH_SECRET = process.env.REFRESH_SECRET;

const ACCESS_EXPIRY = "5m";
const REFRESH_EXPIRY = "7d";

server.use(middlewares);
server.use(cookieParser());
server.use(jsonServer.bodyParser);

server.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "http://localhost:5173");
  res.header("Access-Control-Allow-Credentials", "true");
  res.header(
    "Access-Control-Allow-Headers",
    "Origin, X-Requested-With, Content-Type, Accept",
  );
  res.header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");

  if (req.method === "OPTIONS") {
    return res.sendStatus(200);
  }
  next();
});

function generateTokens(userId, email, name) {
  const accessToken = jwt.sign(
    {
      sub: userId,
      email,
      name,
      type: "access",
    },
    ACCESS_SECRET,
    {expiresIn: ACCESS_EXPIRY}
  );

  const refreshToken = jwt.sign (
    {sub: userId, type: "refresh"},
    REFRESH_SECRET,
    {expiresIn: REFRESH_EXPIRY}
  )

  return { accessToken, refreshToken }
}

function setAuthCookies(res, accessToken, refreshToken) {
    res.cookie("access_token", accessToken, {
        httpOnly: true,
        secure: false,
        sameSite: 'lax',
        maxAge: 5 * 60 * 1000
    })

      res.cookie("refresh_token", refreshToken, {
        httpOnly: true,
        secure: false,
        sameSite: 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000
    })
}

function clearAuthCookies(res) {
    res.clearCookie("access_token");
    res.clearCookie("refresh_token");
}


//POST /register

server.post("/register", (req, res) => {
    const { email, password, name } = req.body;

    if(!email || !password || !name) {
        return res.status(400).json({error: "Email, password and name are required"})
    }

    const db = JSON.parse(fs.readFileSync("db.json", "utf-8"));

    const existing = db.users.find((u) => u.email === email);

    if(existing) {
        return res.status(400).json({erro: "User already exists"})
    }

    const newUser = {
        id: db.users.length + 1,
        email,
        password,
        name
    }

    db.users.push(newUser);
    fs.writeFileSync("db.json", JSON.stringify(db, null, 2));

    const { accessToken, refreshToken } = generateTokens(newUser.id, email, name);
    setAuthCookies(res, accessToken, refreshToken);

    const { password: _, ...safeUser} = newUser;
    res.status(201).json({user: safeUser})
})

//POST /login 

server.post("/login", (req, res) => {
    const { email, password } = req.body;

    const db = JSON.parse(fs.readFileSync("db.json", "utf-8"));

    const user = db.users.find(u => u.email === email && u.password === password);

    if(!user) {
        return res.status(401).json({error: "Invalid email or password"});
    }

    const { accessToken, refreshToken } = generateTokens(user.id, user.email, user.password);
    setAuthCookies(res, accessToken, refreshToken);

    const { password: _, ...safeUser } = user;
    res.json({user: safeUser});
})

//POST refresh

server.post("/refresh", (req, res) => {
  const { refresh_token } = req.cookies;

  if (!refresh_token) {
    return res.status(401).json({ error: "No refresh token" });
  }

  try {
    const payload = jwt.verify(refresh_token, REFRESH_SECRET);

    if (payload.type !== "refresh") {
      return res.status(401).json({ error: "invalid token type" });
    }

    const db = JSON.parse(fs.readFileSync("db.json", "utf-8"));
    const user = db.users.find((u) => u.id === payload.sub);

    if (!user) {
      return res.status(401).json({ error: "user not found" });
    }

    const { accessToken, refreshToken: newRefreshToken } = generateTokens(
      user.id,
      user.email,
      user.name,
    );
    setAuthCookies(res, accessToken, newRefreshToken);

    res.json({ message: "Token refreshed" });
  } catch (error) {
    clearAuthCookies(res);
    return res.status(401).json({ error: "invalid or expired refresh token" });
  }
});

//POST /logout
server.post("/logout", (req, res) => {
  clearAuthCookies(res);
  res.json({ message: "Logged out" });
});

//GET /me
server.get("/me", (req, res) => {
  const { access_token } = req.cookies;

  if (!access_token) {
    return res.status(401).json({ error: "not authenticated" });
  }

  try {
    const payload = jwt.verify(access_token, ACCESS_SECRET);

    if (payload.type !== "access") {
      return res.status(401).json({ error: "invalid token type" });
    }

    const db = JSON.parse(fs.readFileSync("db.json", "utf-8"));
    const user = db.users.find((u) => u.id === payload.sub);

    if (!user) {
      return res.status(401).json({ error: "User not found" });
    }

    const { password: _, ...safeUser } = user;
    res.json(safeUser);
  } catch (error) {
    return res.status(401).json({ error: "invalid or expired token" });
  }
});

//auth middleware for protected routes
server.use((req, res, next) => {
  if (
    req.path === "/login" ||
    req.path === "/register" ||
    req.path === "/refresh"
  ) {
    return next();
  }

  const { access_token } = req.cookies;

  if (!access_token) {
    return res.status(401).json({ error: "authentication required" });
  }

  try {
    const payload = jwt.verify(access_token, ACCESS_SECRET);
    req.userId = payload.sub;
    next();
  }
  catch(error) {
    return res.status(401).json({ error: "invalid or expired token" });
  }
});

server.use(router);

const PORT = 3000;
server.listen(PORT, () => {
    console.log(`server running on http://localhost:${PORT}`);
})