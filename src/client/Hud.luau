--!nonstrict
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TweenService = game:GetService("TweenService")
local UserInputService = game:GetService("UserInputService")

local Config = require(ReplicatedStorage.Shared.Config)
local Physics = require(ReplicatedStorage.Shared.WheeliePhysics)
local Remotes = ReplicatedStorage.Remotes
local player = Players.LocalPlayer

local INK, PANEL, SOFT, HOT, GOOD =
	Color3.fromRGB(255, 255, 255), Color3.fromRGB(22, 22, 27), Color3.fromRGB(176, 172, 180), Color3.fromRGB(255, 120, 60), Color3.fromRGB(110, 230, 150)
local BOLD, BODY = Enum.Font.GothamBold, Enum.Font.GothamMedium

local Hud = { touch = { throttle = 0, brake = 0, steer = 0, weight = 0 } }

local function make(class, props, parent)
	local object = Instance.new(class)
	for key, value in props do
		object[key] = value
	end
	object.Parent = parent
	return object
end
local function round(object, radius)
	make("UICorner", { CornerRadius = UDim.new(0, radius or 10) }, object)
	return object
end
local function text(parent, props)
	local base = {
		BackgroundTransparency = 1, TextColor3 = INK, Font = BODY, TextSize = 16,
		TextXAlignment = Enum.TextXAlignment.Left, Size = UDim2.new(1, 0, 0, 20),
	}
	for key, value in props do
		base[key] = value
	end
	return make("TextLabel", base, parent)
end
local function panel(parent, props)
	local base = { BackgroundColor3 = PANEL, BackgroundTransparency = 0.25, BorderSizePixel = 0 }
	for key, value in props do
		base[key] = value
	end
	return round(make("Frame", base, parent))
end

local gui = make("ScreenGui", { Name = "WheelieHud", ResetOnSpawn = false, IgnoreGuiInset = false }, player:WaitForChild("PlayerGui"))

-- Wheelie card, top centre
local card = panel(gui, { AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 0, 14), Size = UDim2.fromOffset(220, 96), Visible = false })
text(card, { Text = "Wheelie", TextColor3 = SOFT, Position = UDim2.fromOffset(14, 8) })
local multiplier = text(card, { Position = UDim2.fromOffset(-14, 8), TextXAlignment = Enum.TextXAlignment.Right, Font = BOLD })
local timer = text(card, { Position = UDim2.fromOffset(14, 28), Size = UDim2.new(1, -28, 0, 36), TextSize = 34, Font = BOLD })
local earned = text(card, { Position = UDim2.fromOffset(14, 68), TextColor3 = HOT, Font = BOLD, TextSize = 18 })

-- Cash, top left
local wallet = panel(gui, { Position = UDim2.fromOffset(14, 14), Size = UDim2.fromOffset(170, 62) })
local cash = text(wallet, { Position = UDim2.fromOffset(12, 7), Size = UDim2.new(1, -24, 0, 26), TextSize = 24, Font = BOLD })
local best = text(wallet, { Position = UDim2.fromOffset(12, 35), TextColor3 = SOFT, TextSize = 14 })

-- Speed, balance and fender, bottom centre
local dash = panel(gui, { AnchorPoint = Vector2.new(0.5, 1), Position = UDim2.new(0.5, 0, 1, -16), Size = UDim2.fromOffset(280, 92) })
local speed = text(dash, { Position = UDim2.fromOffset(14, 8), Size = UDim2.fromOffset(120, 34), TextSize = 32, Font = BOLD })
local fender = text(dash, { Position = UDim2.fromOffset(-14, 14), TextXAlignment = Enum.TextXAlignment.Right, TextSize = 14 })
local bar = round(make("Frame", { Position = UDim2.fromOffset(14, 54), Size = UDim2.new(1, -28, 0, 12), BackgroundColor3 = Color3.fromRGB(62, 60, 68), BorderSizePixel = 0 }, dash), 6)
local MAX = Config.Physics.LoopAngle
local function zone(from, to, color)
	make("Frame", { Position = UDim2.fromScale(from / MAX, 0), Size = UDim2.fromScale((to - from) / MAX, 1), BackgroundColor3 = color, BorderSizePixel = 0 }, bar)
end
local balance = math.deg(Physics.BalanceAngle)
zone(balance - 7, balance + 7, GOOD)
zone(Config.Fender.ScrapeAngle, MAX, HOT)
local needle = round(make("Frame", { AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0, 0.5), Size = UDim2.fromOffset(5, 22), BackgroundColor3 = INK, BorderSizePixel = 0, ZIndex = 3 }, bar), 3)
text(dash, { Text = "Keep the needle in the green", TextColor3 = SOFT, TextSize = 12, Position = UDim2.fromOffset(14, 70), Size = UDim2.new(1, -28, 0, 16) })

-- Messages
local toast = text(gui, { AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.fromScale(0.5, 0.24), Size = UDim2.fromOffset(460, 40), TextXAlignment = Enum.TextXAlignment.Center, TextSize = 28, Font = BOLD, TextTransparency = 1, TextStrokeColor3 = PANEL })
local fade
function Hud.toast(message: string, color: Color3?)
	if fade then
		fade:Cancel()
	end
	toast.Text = message
	toast.TextColor3 = color or INK
	toast.TextTransparency = 0
	toast.TextStrokeTransparency = 0.5
	fade = TweenService:Create(toast, TweenInfo.new(0.6, Enum.EasingStyle.Quad, Enum.EasingDirection.In, 0, false, 1.4), { TextTransparency = 1, TextStrokeTransparency = 1 })
	fade:Play()
end

-- Garage panel
local function button(parent, props)
	local base = { BackgroundColor3 = Color3.fromRGB(48, 46, 54), TextColor3 = INK, Font = BOLD, TextSize = 15, BorderSizePixel = 0, AutoButtonColor = true }
	for key, value in props do
		base[key] = value
	end
	return round(make("TextButton", base, parent), 8)
end
local shop = panel(gui, { AnchorPoint = Vector2.new(1, 0), Position = UDim2.new(1, -14, 0, 110), Size = UDim2.fromOffset(250, 290), BackgroundTransparency = 0.1, Visible = false })
local list = make("ScrollingFrame", { Position = UDim2.fromOffset(10, 10), Size = UDim2.new(1, -20, 1, -20), BackgroundTransparency = 1, BorderSizePixel = 0, ScrollBarThickness = 4, CanvasSize = UDim2.new(), AutomaticCanvasSize = Enum.AutomaticSize.Y }, shop)
make("UIListLayout", { Padding = UDim.new(0, 6), SortOrder = Enum.SortOrder.LayoutOrder }, list)
local toggleShop = button(gui, { Text = "Garage", AnchorPoint = Vector2.new(1, 0), Position = UDim2.new(1, -14, 0, 60), Size = UDim2.fromOffset(110, 42) })
toggleShop.Activated:Connect(function()
	shop.Visible = not shop.Visible
end)

local order, refreshers = 0, {}
local function row(props)
	order += 1
	props.LayoutOrder = order
	props.Size = UDim2.new(1, -6, 0, 36)
	return button(list, props)
end
local function heading(label)
	order += 1
	text(list, { Text = label, TextColor3 = SOFT, TextSize = 13, LayoutOrder = order })
end
local function buy(kind, id)
	local ok, message = Remotes.Shop:InvokeServer(kind, id)
	Hud.toast(message, if ok then GOOD else HOT)
end
local function section(title, kind, items, ownedAttribute, currentAttribute)
	heading(title)
	for id, item in items do
		local entry = row({ Text = "" })
		entry.Activated:Connect(function()
			buy(kind, id)
		end)
		table.insert(refreshers, function()
			local owned = (player:GetAttribute(ownedAttribute) or ""):find(`,{id},`, 1, true)
			local current = player:GetAttribute(currentAttribute) == id
			entry.Text = item.name .. (if current then "  (on)" elseif owned then "" else `  ${item.cost}`)
			entry.TextColor3 = if current then GOOD elseif owned then INK else SOFT
		end)
	end
end
section("POWER MAP", "map", Config.PowerMaps, "OwnedMaps", "Map")
section("PLASTICS", "color", Config.Colors, "OwnedColors", "Color")
heading("PARTS")
row({ Text = `New rear fender  ${Config.Fender.RepairCost}` }).Activated:Connect(function()
	buy("repair")
end)

local function refresh()
	cash.Text = `${player:GetAttribute("Cash") or 0}`
	best.Text = string.format("Best wheelie %.1fs", player:GetAttribute("Best") or 0)
	for _, fn in refreshers do
		fn()
	end
end
player.AttributeChanged:Connect(refresh)
refresh()

-- Controls: touch buttons on phones, a key hint on keyboards
local touchGui = make("Frame", { Size = UDim2.fromScale(1, 1), BackgroundTransparency = 1, Visible = false }, gui)
local function hold(label, anchor, x, y, w, h, key, value)
	local b = button(touchGui, { Text = label, AnchorPoint = Vector2.new(anchor, 1), Position = UDim2.new(anchor, x, 1, y), Size = UDim2.fromOffset(w, h), BackgroundTransparency = 0.35 })
	local active
	b.InputBegan:Connect(function(input)
		if input.UserInputType == Enum.UserInputType.Touch then
			active = input
			Hud.touch[key] = value
		end
	end)
	-- Listen globally: the finger may slide off the button before lifting.
	UserInputService.InputEnded:Connect(function(input)
		if input == active then
			active = nil
			if Hud.touch[key] == value then
				Hud.touch[key] = 0
			end
		end
	end)
end
hold("Left", 0, 16, -20, 72, 84, "steer", -1)
hold("Right", 0, 96, -20, 72, 84, "steer", 1)
hold("Gas", 1, -16, -20, 84, 110, "throttle", 1)
hold("Brake", 1, -108, -20, 76, 72, "brake", 1)
hold("Lean back", 1, -108, -100, 76, 56, "weight", 1)
hold("Lean fwd", 1, -16, -138, 84, 48, "weight", -1)

local hint = panel(gui, { AnchorPoint = Vector2.new(0, 1), Position = UDim2.new(0, 14, 1, -16), Size = UDim2.fromOffset(214, 172), Visible = false })
text(hint, {
	Text = "W  gas\nS  rear brake (drops the front)\nA / D  steer\nSpace  lean back\nShift  lean forward\nC  camera    F  get on / off\nR  back to the road    H  hide",
	Position = UDim2.fromOffset(12, 8), Size = UDim2.new(1, -20, 1, -16), TextSize = 13, LineHeight = 1.25, TextYAlignment = Enum.TextYAlignment.Top,
})
local small = button(gui, { Text = "Reset", AnchorPoint = Vector2.new(1, 0), Position = UDim2.new(1, -132, 0, 60), Size = UDim2.fromOffset(74, 42) })
small.Activated:Connect(function()
	Remotes.Reset:FireServer()
end)
if UserInputService.TouchEnabled and not UserInputService.KeyboardEnabled then
	touchGui.Visible = true
	dash.Size = UDim2.fromOffset(230, 92)
elseif UserInputService.KeyboardEnabled then
	hint.Visible = true
end
function Hud.toggleHint()
	hint.Visible = not hint.Visible
end

function Hud.update(state, score, currentMultiplier: number, fenderHealth: number)
	speed.Text = `{math.floor(state.speed / Config.STUDS_PER_METER * 2.237 + 0.5)} mph`
	needle.Position = UDim2.fromScale(math.clamp(math.deg(state.pitch) / MAX, 0, 1), 0.5)
	fender.Text = if fenderHealth <= 0 then "Fender snapped" else `Fender {fenderHealth}%`
	fender.TextColor3 = if fenderHealth < 40 then HOT else SOFT
	card.Visible = score.active
	if score.active then
		timer.Text = string.format("%.2fs", score.time)
		multiplier.Text = `x{currentMultiplier}`
		earned.Text = `+${math.floor(score.cash)}`
	end
end
function Hud.idle()
	card.Visible = false
end

Hud.GOOD, Hud.HOT = GOOD, HOT
return Hud
