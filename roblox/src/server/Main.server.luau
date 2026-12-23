--!nonstrict
-- Owns bikes, cash, records, fender wear and the shop. The riding player's client
-- moves the bike; everything that earns money is measured here from its position.

local DataStoreService = game:GetService("DataStoreService")
local Debris = game:GetService("Debris")
local PhysicsService = game:GetService("PhysicsService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local Config = require(ReplicatedStorage.Shared.Config)
local Physics = require(ReplicatedStorage.Shared.WheeliePhysics)
local Score = require(ReplicatedStorage.Shared.WheelieScore)
local Remotes = ReplicatedStorage.Remotes

local ROOT_OFFSET = CFrame.new(unpack(Config.ROOT_OFFSET))
local spawnPad = workspace.Map.Spawn

local bikes = Instance.new("Folder")
bikes.Name = "Bikes"
bikes.Parent = workspace

for _, group in { "Rider", "Walker", "Bike" } do
	PhysicsService:RegisterCollisionGroup(group)
end
PhysicsService:CollisionGroupSetCollidable("Rider", "Default", false)
PhysicsService:CollisionGroupSetCollidable("Rider", "Rider", false)
PhysicsService:CollisionGroupSetCollidable("Rider", "Walker", false)
PhysicsService:CollisionGroupSetCollidable("Rider", "Bike", false)
PhysicsService:CollisionGroupSetCollidable("Walker", "Bike", false)
PhysicsService:CollisionGroupSetCollidable("Bike", "Bike", false)

type Session = { [string]: any }
local sessions: { [Player]: Session } = {}

---------------------------------------------------------------- saving

local store
do
	local ok, result = pcall(function()
		return DataStoreService:GetDataStore("WheelieHighway_v1")
	end)
	if ok then
		store = result
	else
		warn("Saving is off (publish the place and enable Studio API access):", result)
	end
end

local function defaults()
	return { cash = 0, best = 0, map = 1, color = 1, maps = { ["1"] = true }, colors = { ["1"] = true, ["2"] = true } }
end

local function load(player: Player)
	local data = defaults()
	if not store then
		return data, false
	end
	for attempt = 1, 3 do
		local ok, saved = pcall(function()
			return store:GetAsync(`player_{player.UserId}`)
		end)
		if ok then
			for key, value in saved or {} do
				data[key] = value
			end
			return data, true
		end
		task.wait(attempt)
	end
	return data, false -- never save over progress we failed to read
end

local function save(player: Player)
	local session = sessions[player]
	if not (session and session.canSave) then
		return
	end
	local ok, err = pcall(function()
		store:SetAsync(`player_{player.UserId}`, session.data)
	end)
	if not ok then
		warn("Save failed for", player.UserId, err)
	end
end

local function publish(player: Player)
	local session = sessions[player]
	local data = session.data
	local function owned(set)
		local list = {}
		for id in set do
			table.insert(list, id)
		end
		return "," .. table.concat(list, ",") .. ","
	end
	player:SetAttribute("Cash", data.cash)
	player:SetAttribute("Best", data.best)
	player:SetAttribute("Map", data.map)
	player:SetAttribute("Color", data.color)
	player:SetAttribute("OwnedMaps", owned(data.maps))
	player:SetAttribute("OwnedColors", owned(data.colors))
	session.cashStat.Value = data.cash
	session.bestStat.Value = math.floor(data.best * 10) / 10
end

---------------------------------------------------------------- bike

local function eachFender(bike, fn)
	for _, part in bike:GetChildren() do
		if part:IsA("BasePart") and part.Name:match("^BodyFender") then
			fn(part)
		end
	end
end

local function paint(bike, colorId: number)
	local color = Color3.fromRGB(unpack(Config.Colors[colorId].rgb))
	for _, part in bike:GetChildren() do
		if part:IsA("BasePart") and part.Name:match("^Body") then
			part.Color = color
		end
	end
end

local function repairFender(bike)
	bike:SetAttribute("Fender", 100)
	eachFender(bike, function(part)
		part.Transparency = 0
	end)
end

local function snapFender(bike)
	local debris = Instance.new("Model")
	debris.Name = "BrokenFender"
	local first
	eachFender(bike, function(part)
		local piece = part:Clone()
		piece:ClearAllChildren()
		piece.Massless = false
		piece.CanCollide = true
		piece.CollisionGroup = "Bike"
		piece.Parent = debris
		if first then
			local weld = Instance.new("WeldConstraint")
			weld.Part0, weld.Part1 = first, piece
			weld.Parent = piece
		else
			first = piece
		end
		part.Transparency = 1
	end)
	debris.Parent = bikes.Parent
	if first then
		first.AssemblyLinearVelocity = bike.PrimaryPart.AssemblyLinearVelocity * 0.6 + Vector3.new(0, 18, 0)
		first.AssemblyAngularVelocity = Vector3.new(9, 4, 6)
	end
	Debris:AddItem(debris, 8)
end

local function setCharacterGroup(character: Model, group: string)
	for _, part in character:GetDescendants() do
		if part:IsA("BasePart") then
			part.CollisionGroup = group
		end
	end
end

local function setGrip(character: Model, bike, enabled: boolean)
	local humanoid = character:FindFirstChildOfClass("Humanoid")
	if not humanoid or humanoid.RigType ~= Enum.HumanoidRigType.R15 then
		return
	end
	local limbs = {
		{ "LeftUpperArm", "LeftHand", "GripLeft" },
		{ "RightUpperArm", "RightHand", "GripRight" },
		{ "LeftUpperLeg", "LeftFoot", "FootLeft" },
		{ "RightUpperLeg", "RightFoot", "FootRight" },
	}
	for _, limb in limbs do
		local name = "Grip_" .. limb[2]
		local ik = humanoid:FindFirstChild(name)
		if not ik then
			ik = Instance.new("IKControl")
			ik.Name = name
			ik.Type = Enum.IKControlType.Position
			ik.SmoothTime = 0
			ik.ChainRoot = character:FindFirstChild(limb[1])
			ik.EndEffector = character:FindFirstChild(limb[2])
			ik.Parent = humanoid
		end
		ik.Target = bike:FindFirstChild(limb[3])
		ik.Enabled = enabled and ik.ChainRoot ~= nil and ik.EndEffector ~= nil
	end
end

local function rider(player: Player)
	local character = player.Character
	local humanoid = character and character:FindFirstChildOfClass("Humanoid")
	local root = character and character:FindFirstChild("HumanoidRootPart")
	if humanoid and root and humanoid.Health > 0 then
		return character, humanoid, root
	end
	return nil
end

-- axle: CFrame of the point on the ground under the rear wheel, facing forward.
local function ride(player: Player, at: CFrame)
	local session = sessions[player]
	local character, humanoid = rider(player)
	if not session or not character then
		return
	end
	local bike, root = session.bike, session.bike.PrimaryPart
	root.CanCollide = false
	root.Anchored = true
	root.AssemblyLinearVelocity = Vector3.zero
	root.AssemblyAngularVelocity = Vector3.zero
	root.CFrame = at * CFrame.new(0, Config.WHEEL_RADIUS, 0) * ROOT_OFFSET
	setCharacterGroup(character, "Rider")
	if bike.Seat.Occupant ~= humanoid then
		bike.Seat:Sit(humanoid)
	end
	setGrip(character, bike, true)
	Score.reset(session.score)
	root.Anchored = false
	root:SetNetworkOwner(player)
	session.lastPosition = root.Position
	session.emptyFor = 0
	session.riding = true
	bike:SetAttribute("Riding", true)
	Remotes.Ride:FireClient(player, bike, at)
end

local function release(player: Player)
	local session = sessions[player]
	session.riding = false
	session.bike:SetAttribute("Riding", false)
	Score.reset(session.score)
	local character, humanoid = rider(player)
	if character then
		setGrip(character, session.bike, false)
		humanoid.Sit = false
		setCharacterGroup(character, "Walker")
	end
end

---------------------------------------------------------------- track

-- Nearest spot on the highway, facing whichever way the rider was already going.
local HALF, RADIUS, LANE = 1500, 300, 7
local function nearestRoad(position: Vector3, look: Vector3): CFrame
	local centre, forward
	if math.abs(position.Z) <= HALF then
		centre = Vector3.new(if position.X >= 0 then RADIUS else -RADIUS, 0, position.Z)
		forward = Vector3.zAxis
	else
		local pivot = Vector3.new(0, 0, HALF * math.sign(position.Z))
		local out = (position - pivot) * Vector3.new(1, 0, 1)
		out = if out.Magnitude > 1 then out.Unit else Vector3.xAxis
		centre = pivot + out * RADIUS
		forward = Vector3.yAxis:Cross(out)
	end
	if forward:Dot(look) < 0 then
		forward = -forward
	end
	local frame = CFrame.lookAt(centre, centre + forward)
	return frame * CFrame.new(LANE, 0, 0)
end

local function flatLook(cf: CFrame): Vector3
	local look = cf.LookVector * Vector3.new(1, 0, 1)
	return if look.Magnitude > 0.05 then look.Unit else Vector3.zAxis
end

local function crash(player: Player, reason: string)
	local session = sessions[player]
	if not session or not session.riding then
		return
	end
	local lost = math.floor(session.score.cash)
	local root = session.bike.PrimaryPart
	local velocity = root.AssemblyLinearVelocity
	local back = nearestRoad(root.Position, flatLook(root.CFrame))
	release(player)
	root:SetNetworkOwner(nil)
	root.CollisionGroup = "Bike"
	root.CanCollide = true
	root.CFrame += Vector3.new(0, 0.5, 0)
	root.AssemblyLinearVelocity = velocity * (if reason == "wall" then -0.25 else 0.7) + Vector3.new(0, 10, 0)
	root.AssemblyAngularVelocity = root.CFrame.RightVector * 5 + Vector3.new(0, 3, 0)
	Remotes.Crash:FireClient(player, reason, lost, velocity)

	session.token += 1
	local token = session.token
	task.delay(Config.CRASH_SECONDS, function()
		if sessions[player] == session and session.token == token then
			ride(player, back)
		end
	end)
end

---------------------------------------------------------------- remotes

Remotes.Crash.OnServerEvent:Connect(function(player, reason)
	crash(player, if reason == "wall" then "wall" else "loop")
end)

local function ready(player: Player)
	local session = sessions[player]
	if not session or not session.bike or os.clock() - session.lastAction < 0.5 then
		return nil
	end
	session.lastAction = os.clock()
	return session
end

Remotes.Reset.OnServerEvent:Connect(function(player)
	local session = ready(player)
	if session and session.riding then
		local cf = session.bike.PrimaryPart.CFrame
		session.token += 1
		ride(player, nearestRoad(cf.Position, flatLook(cf)))
	end
end)

Remotes.Toggle.OnServerEvent:Connect(function(player)
	local session = ready(player)
	local character, _, characterRoot = rider(player)
	if not session or not character then
		return
	end
	local bikeRoot = session.bike.PrimaryPart
	session.token += 1
	if session.riding then
		local look = flatLook(bikeRoot.CFrame)
		local position = bikeRoot.Position
		release(player)
		Remotes.Toggle:FireClient(player)
		bikeRoot.Anchored = true
		local ground = Vector3.new(position.X, 0, position.Z) - look * 2
		bikeRoot.CFrame = CFrame.lookAt(ground, ground + look) * CFrame.new(0, Config.WHEEL_RADIUS, 0) * ROOT_OFFSET
		task.wait()
		character:PivotTo(bikeRoot.CFrame * CFrame.new(-4, 2.5, 0))
	else
		local look = flatLook(characterRoot.CFrame)
		local ground = characterRoot.Position * Vector3.new(1, 0, 1)
		ride(player, CFrame.lookAt(ground, ground + look))
	end
end)

local SHOP = {
	map = { list = Config.PowerMaps, owned = "maps" },
	color = { list = Config.Colors, owned = "colors" },
}

Remotes.Shop.OnServerInvoke = function(player, kind, id)
	local session = sessions[player]
	if not session or not session.bike then
		return false, "Still loading"
	end
	local data = session.data
	if kind == "repair" then
		if session.bike:GetAttribute("Fender") >= 100 then
			return false, "Fender is already fine"
		elseif data.cash < Config.Fender.RepairCost then
			return false, "Not enough cash"
		end
		data.cash -= Config.Fender.RepairCost
		repairFender(session.bike)
		publish(player)
		return true, "Fender replaced"
	end
	local shop = if type(kind) == "string" then SHOP[kind] else nil
	local item = shop and type(id) == "number" and shop.list[id]
	if not item then
		return false, "Unknown item"
	end
	local owned = data[shop.owned]
	if not owned[tostring(id)] then
		if data.cash < item.cost then
			return false, "Not enough cash"
		end
		data.cash -= item.cost
		owned[tostring(id)] = true
	end
	data[kind] = id
	if kind == "color" then
		paint(session.bike, id)
	end
	publish(player)
	return true, item.name
end

---------------------------------------------------------------- scoring

RunService.Heartbeat:Connect(function(dt)
	for player, session in sessions do
		if not session.riding then
			continue
		end
		local bike = session.bike
		local root = bike.PrimaryPart
		if not root or bike.Seat.Occupant == nil then
			-- Rider died or left the seat some other way.
			session.emptyFor = (session.emptyFor or 0) + dt
			if session.emptyFor > 0.5 then
				release(player)
				Remotes.Toggle:FireClient(player)
				if root then
					root.Anchored = true
				end
			end
			continue
		end
		session.emptyFor = 0
		local look = root.CFrame.LookVector
		local pitch = if root.CFrame.UpVector.Y < 0 then math.pi / 2 else math.asin(math.clamp(look.Y, -1, 1))
		-- Smoothed ground covered, capped at what the owned power map can do.
		local moved = ((root.Position - session.lastPosition) * Vector3.new(1, 0, 1)).Magnitude / math.max(dt, 1 / 240)
		session.lastPosition = root.Position
		local top = Config.PowerMaps[session.data.map].top
		session.speed += (math.min(moved, top) - session.speed) * math.min(1, dt * 8)

		local health = bike:GetAttribute("Fender")
		local scraping = health > 0 and pitch > Physics.scrapeAngle(health) and session.speed > 3
		if scraping then
			session.wear += Score.fenderDamage(session.speed, dt)
			if session.wear >= 1 then
				local whole = math.floor(session.wear)
				session.wear -= whole
				health = math.max(0, health - whole)
				bike:SetAttribute("Fender", health)
				if health == 0 then
					snapFender(bike)
				end
			end
		end

		local result = Score.step(session.score, pitch, session.speed, scraping, dt)
		if result then
			local record = result.time > session.data.best
			session.data.cash += result.cash
			if record then
				session.data.best = result.time
			end
			publish(player)
			Remotes.Landed:FireClient(player, result.time, result.cash, record)
		end
	end
end)

---------------------------------------------------------------- players

local function spawnRider(player: Player, character: Model)
	local session = sessions[player]
	character:WaitForChild("HumanoidRootPart", 10)
	character:WaitForChild("Humanoid", 10)
	if not player:HasAppearanceLoaded() then
		task.wait(1.5)
	end
	if sessions[player] ~= session or player.Character ~= character then
		return
	end
	session.token += 1
	local slot = player.UserId % 7 - 3
	local pad = spawnPad.CFrame
	local at = pad * CFrame.new(slot * 5, -spawnPad.Size.Y, 0)
	ride(player, CFrame.new(at.X, 0, at.Z) * at.Rotation)
end

local function join(player: Player)
	if sessions[player] then
		return
	end
	local stats = Instance.new("Folder")
	stats.Name = "leaderstats"
	local cashStat = Instance.new("IntValue")
	cashStat.Name = "Cash"
	cashStat.Parent = stats
	local bestStat = Instance.new("NumberValue")
	bestStat.Name = "Best (s)"
	bestStat.Parent = stats
	stats.Parent = player

	local session: Session = {
		score = Score.new(), riding = false, speed = 0, wear = 0, token = 0, lastAction = 0,
		cashStat = cashStat, bestStat = bestStat,
	}
	sessions[player] = session
	session.data, session.canSave = load(player)
	if not player.Parent then
		sessions[player] = nil
		return
	end
	local bike = ReplicatedStorage.VargBike:Clone()
	bike.Name = `Bike_{player.UserId}`
	bike.PrimaryPart.Anchored = true
	bike:PivotTo(CFrame.new(210, 3, 0))
	bike:SetAttribute("Riding", false)
	repairFender(bike)
	paint(bike, session.data.color)
	bike.Parent = bikes
	session.bike = bike
	publish(player)

	player.CharacterAdded:Connect(function(character)
		spawnRider(player, character)
	end)
	if player.Character then
		spawnRider(player, player.Character)
	end
end

Players.PlayerAdded:Connect(join)
for _, player in Players:GetPlayers() do
	task.spawn(join, player)
end

Players.PlayerRemoving:Connect(function(player)
	save(player)
	local session = sessions[player]
	sessions[player] = nil
	if session and session.bike then
		session.bike:Destroy()
	end
end)

task.spawn(function()
	while task.wait(120) do
		for _, player in Players:GetPlayers() do
			save(player)
		end
	end
end)

game:BindToClose(function()
	local pending = 0
	for _, player in Players:GetPlayers() do
		pending += 1
		task.spawn(function()
			save(player)
			pending -= 1
		end)
	end
	local deadline = os.clock() + 20
	while pending > 0 and os.clock() < deadline do
		task.wait()
	end
end)
