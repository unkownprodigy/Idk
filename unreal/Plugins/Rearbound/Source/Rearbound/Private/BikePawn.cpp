#include "BikePawn.h"
#include "Camera/CameraComponent.h"
#include "Components/AudioComponent.h"
#include "Components/InstancedStaticMeshComponent.h"
#include "Components/PointLightComponent.h"
#include "Components/PoseableMeshComponent.h"
#include "Components/SpotLightComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/SkeletalMesh.h"
#include "Engine/StaticMesh.h"
#include "Engine/World.h"
#include "EngineUtils.h"
#include "GameFramework/PlayerController.h"
#include "InputCoreTypes.h"
#include "Kismet/GameplayStatics.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Misc/DateTime.h"
#include "RearboundGameMode.h"
#include "RearboundSky.h"
#include "RearboundStage.h"
#include "ReferenceSkeleton.h"
#include "Sound/SoundBase.h"

namespace
{
	// The game has y up, 3 units to a metre and -z forward. Unreal's glTF importer puts x, y, z at X, Z, Y in centimetres, and so does this.
	constexpr double Scale = 100.0 / rb::Units;
	FVector ToUnreal(const rb::Vec& V) { return FVector(V.x, V.z, V.y) * Scale; }
	FQuat ToUnreal(const rb::Quat& Q) { return FQuat(-Q.x, -Q.z, -Q.y, Q.w); }
	FTransform ToUnreal(const rb::Frame& F) { return FTransform(ToUnreal(F.turn), ToUnreal(F.at)); }
	FLinearColor Hex(uint32 Colour) { return FLinearColor(FColor(Colour >> 16 & 255, Colour >> 8 & 255, Colour & 255)); }
	const TCHAR* const Slot = TEXT("Rearbound");
	const TCHAR* const PartNames[] = { TEXT("body"), TEXT("rear"), TEXT("front"), TEXT("turn"), TEXT("fender") };
	const TCHAR* const CarNames[] = { TEXT("car_sedan"), TEXT("car_hatch"), TEXT("car_suv"), TEXT("car_pickup"), TEXT("car_van"), TEXT("car_box"), TEXT("car_semi"), TEXT("car_cop") };
	const FColor Paints[] = { FColor(233, 232, 228), FColor(13, 14, 16), FColor(58, 61, 66), FColor(159, 163, 166), FColor(27, 44, 74), FColor(110, 18, 22), FColor(36, 68, 122), FColor(201, 199, 191), FColor(75, 74, 66), FColor(23, 25, 28), FColor(168, 34, 28), FColor(47, 66, 56) };
	const FTransform Nowhere(FQuat(0, 0, 0, 1), FVector(0, 0, -100000), FVector(0.001, 0.001, 0.001));
	constexpr int32 CoinsShown = 48;
}

ABikePawn::ABikePawn()
{
	PrimaryActorTick.bCanEverTick = true;
	RootComponent = CreateDefaultSubobject<USceneComponent>(TEXT("Root"));
	Camera = CreateDefaultSubobject<UCameraComponent>(TEXT("Camera"));
	Camera->SetupAttachment(RootComponent);
	Camera->SetUsingAbsoluteLocation(true);
	Camera->SetUsingAbsoluteRotation(true);
	bUseControllerRotationYaw = false;
}

void ABikePawn::Place(USceneComponent* Part)
{
	Part->SetMobility(EComponentMobility::Movable);
	Part->SetupAttachment(RootComponent);
	Part->SetUsingAbsoluteLocation(true);
	Part->SetUsingAbsoluteRotation(true);
	Part->SetUsingAbsoluteScale(true);
}

UStaticMeshComponent* ABikePawn::AddPart(const TCHAR* MeshName)
{
	UStaticMeshComponent* Part = NewObject<UStaticMeshComponent>(this);
	Place(Part);
	Part->SetCollisionEnabled(ECollisionEnabled::NoCollision); // rb::RideGame does its own
	Part->SetStaticMesh(MeshName ? Stage->Mesh(MeshName) : nullptr);
	Part->RegisterComponent();
	return Part;
}

UInstancedStaticMeshComponent* ABikePawn::AddMany(const TCHAR* MeshName, const TCHAR* MaterialName, int32 Count, int32 Floats)
{
	UInstancedStaticMeshComponent* Many = NewObject<UInstancedStaticMeshComponent>(this);
	Place(Many);
	Many->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	Many->SetCastShadow(false);
	Many->SetStaticMesh(Stage->Mesh(MeshName));
	Many->SetMaterial(0, Stage->Material(MaterialName));
	Many->SetNumCustomDataFloats(Floats);
	Many->RegisterComponent();
	for (int32 Index = 0; Index < Count; ++Index) Many->AddInstance(Nowhere);
	return Many;
}

void ABikePawn::AddFigure()
{
	FRearboundFigure& Figure = Figures.AddDefaulted_GetRef();
	for (int32 Index = 0; Index < UE_ARRAY_COUNT(PartNames); ++Index) Figure.Parts.Add(AddPart(nullptr));
	Figure.Rider = NewObject<UPoseableMeshComponent>(this);
	Place(Figure.Rider);
	Figure.Rider->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	Figure.Rider->SetSkinnedAssetAndUpdate(Stage->Rider.Get());
	Figure.Rider->SetBoundsScale(3.f);
	Figure.Rider->RegisterComponent();
	for (int32 Index = 0; Index < 3; ++Index) Figure.Gear.Add(AddPart(nullptr));
	Figure.Lamp = NewObject<USpotLightComponent>(this);
	Place(Figure.Lamp);
	Figure.Lamp->SetInnerConeAngle(12.f);
	Figure.Lamp->SetOuterConeAngle(34.f);
	Figure.Lamp->SetAttenuationRadius(6000.f);
	Figure.Lamp->SetIntensityUnits(ELightUnits::Candelas);
	Figure.Lamp->RegisterComponent();
	Figure.Glow = NewObject<UPointLightComponent>(this);
	Place(Figure.Glow);
	Figure.Glow->SetAttenuationRadius(420.f);
	Figure.Glow->SetIntensityUnits(ELightUnits::Candelas);
	Figure.Glow->SetCastShadows(false);
	Figure.Glow->RegisterComponent();
}

void ABikePawn::AddCar(int32 Kind, int32 Index)
{
	FRearboundCar& Car = Cars.AddDefaulted_GetRef();
	Car.Body = AddPart(CarNames[Kind]);
	if (Kind == rb::Semi) Car.Trailer = AddPart(TEXT("car_trailer"));
	for (UStaticMeshComponent* Part : { Car.Body.Get(), Car.Trailer.Get() })
	{
		if (!Part) continue;
		for (int32 At = 0; At < Part->GetNumMaterials(); ++At)
		{
			const UMaterialInterface* Material = Part->GetMaterial(At);
			if (!Material) continue;
			const FString Name = Material->GetName();
			const auto Is = [&Name](const TCHAR* What) { return Name.Contains(What); };
			if (Is(TEXT("car_body")))
			{
				if (UMaterialInstanceDynamic* Paint = Part->CreateAndSetMaterialInstanceDynamic(At)) Paint->SetVectorParameterValue(TEXT("Color"), Kind == rb::CopCar ? FLinearColor(0.02f, 0.02f, 0.024f) : Kind >= rb::Van ? FLinearColor(0.8f, 0.8f, 0.78f) : FLinearColor(Paints[(Index * 7 + 3) % UE_ARRAY_COUNT(Paints)]));
			}
			else if (Is(TEXT("car_lamp1"))) Car.Brakes.Add(Part->CreateAndSetMaterialInstanceDynamic(At));
			else if (Is(TEXT("car_lamp7"))) Car.Red = Part->CreateAndSetMaterialInstanceDynamic(At);
			else if (Is(TEXT("car_lamp8"))) Car.Blue = Part->CreateAndSetMaterialInstanceDynamic(At);
		}
	}
	if (Kind == rb::CopCar)
	{
		Car.Siren = NewObject<UPointLightComponent>(this);
		Place(Car.Siren);
		Car.Siren->SetAttenuationRadius(3000.f);
		Car.Siren->SetIntensityUnits(ELightUnits::Candelas);
		Car.Siren->RegisterComponent();
	}
}

void ABikePawn::BeginPlay()
{
	Super::BeginPlay();
	for (TActorIterator<ARearboundStage> It(GetWorld()); It; ++It) { Stage = *It; break; }
	if (!Stage || !Stage->Rider || !Stage->Mesh(TEXT("varg_body")) || !Stage->Mesh(TEXT("shape_plane")))
	{
		Missing = TEXT("Rearbound: run the setup first (see unreal/README.md, step 4), then open the map /Rearbound/Maps/Highway.");
		UE_LOG(LogTemp, Error, TEXT("%s"), *Missing);
		return;
	}
	Save = Cast<URearboundSave>(UGameplayStatics::LoadGameFromSlot(Slot, 0));
	if (!Save) Save = Cast<URearboundSave>(UGameplayStatics::CreateSaveGameObject(URearboundSave::StaticClass()));
	std::map<std::string, double> Kept;
	for (const TPair<FString, double>& Pair : Save->Kept) Kept[TCHAR_TO_UTF8(*Pair.Key)] = Pair.Value;
	const FDateTime Now = FDateTime::Now();
	World = MakeShared<rb::World>(Kept, Now.GetYear() * 10000 + Now.GetMonth() * 100 + Now.GetDay());

	// Each bone is moved by how far the game has carried it from where it starts, so it does not matter how the importer turned the bones.
	const FReferenceSkeleton& Skeleton = Stage->Rider->GetRefSkeleton();
	for (int32 Bone = 0; Bone < rb::Bones; ++Bone)
	{
		const FName Name(UTF8_TO_TCHAR(rb::BoneName[Bone]));
		int32 Index = Skeleton.FindBoneIndex(Name);
		for (int32 Other = 0; Index == INDEX_NONE && Other < Skeleton.GetNum(); ++Other) if (Skeleton.GetBoneName(Other).ToString().StartsWith(Name.ToString())) Index = Other;
		if (Index == INDEX_NONE) { UE_LOG(LogTemp, Error, TEXT("Rearbound: the rider has no bone called %s"), *Name.ToString()); BoneNames.Add(NAME_None); BoneStarts.Add(FTransform::Identity); continue; }
		FTransform Start = Skeleton.GetRefBonePose()[Index];
		for (int32 Parent = Skeleton.GetParentIndex(Index); Parent != INDEX_NONE; Parent = Skeleton.GetParentIndex(Parent)) Start = Start * Skeleton.GetRefBonePose()[Parent];
		BoneNames.Add(Skeleton.GetBoneName(Index));
		BoneStarts.Add(Start);
	}
	for (int32 Index = 0; Index <= rb::MostMates; ++Index) AddFigure();
	for (int32 Index = 0; Index < rb::MostCars; ++Index) AddCar(World->game.cars[Index].kind, Index);
	for (int32 Index = 0; Index < 6; ++Index)
	{
		USpotLightComponent* Lamp = NewObject<USpotLightComponent>(this);
		Place(Lamp);
		Lamp->SetInnerConeAngle(14.f);
		Lamp->SetOuterConeAngle(32.f);
		Lamp->SetAttenuationRadius(4500.f);
		Lamp->SetIntensityUnits(ELightUnits::Candelas);
		Lamp->RegisterComponent();
		CarLamps.Add(Lamp);
	}
	for (int32 Index = 0; Index < 3; ++Index)
	{
		UStaticMeshComponent* Gate = AddPart(TEXT("shape_cylinder"));
		Gate->SetMaterial(0, Stage->Material(TEXT("fx_beam")));
		Gate->SetCastShadow(false);
		Gates.Add(Gate);
	}
	SparkLight = NewObject<UPointLightComponent>(this);
	Place(SparkLight);
	SparkLight->SetAttenuationRadius(700.f);
	SparkLight->SetIntensityUnits(ELightUnits::Candelas);
	SparkLight->SetCastShadows(false);
	SparkLight->RegisterComponent();
	Streaks = AddMany(TEXT("shape_cube"), TEXT("fx_streak"), rb::Dust::Most[rb::Streak], 4);
	Puffs = AddMany(TEXT("shape_plane"), TEXT("fx_puff"), rb::Dust::Most[rb::Puff], 4);
	Rain = AddMany(TEXT("shape_cube"), TEXT("fx_rain"), rb::Dust::Drops, 0);
	Marks = AddMany(TEXT("shape_plane"), TEXT("fx_mark"), rb::Dust::Marks, 1);
	Coins = AddMany(TEXT("shape_cylinder"), TEXT("fx_coin"), CoinsShown, 0);

	Sky = NewObject<URearboundSky>(this);
	Sky->Find(Stage);
	if (APlayerController* Player = Cast<APlayerController>(GetController())) { Player->SetInputMode(FInputModeGameOnly()); Player->ActivateTouchInterface(nullptr); } // our own buttons, not Unreal's
	Show();
}

void ABikePawn::EndPlay(const EEndPlayReason::Type Reason)
{
	Store();
	Super::EndPlay(Reason);
}

void ABikePawn::Store()
{
	if (!World || !Save) return;
	Save->Kept.Empty();
	for (const auto& [Name, Value] : World->kept) Save->Kept.Add(FString(UTF8_TO_TCHAR(Name.c_str())), Value);
	UGameplayStatics::SaveGameToSlot(Save, Slot, 0);
	World->dirty = false;
}

void ABikePawn::Say(const FString& What, bool bLoud) { Said = What; SaidFor = 0; bSaidLoud = bLoud; }

void ABikePawn::ReadKeys(rb::Controls& Controls, rb::Keys& Keys)
{
	const APlayerController* Player = Cast<APlayerController>(GetController());
	if (!Player) return;
	const auto Down = [Player](const FKey& Key) { return Player->IsInputKeyDown(Key); };
	const auto Hit = [Player](const FKey& Key) { return Player->WasInputKeyJustPressed(Key); };
	const auto Stick = [Player](const FKey& Key) { const double Value = Player->GetInputAnalogKeyState(Key), Size = FMath::Abs(Value); return Size < 0.15 ? 0.0 : FMath::Sign(Value) * (Size - 0.15) / 0.85; };
	const auto Both = [&Down](const FKey& More, const FKey& Less) { return (Down(More) ? 1.0 : 0.0) - (Down(Less) ? 1.0 : 0.0); };
	const bool bMenu = World->at == rb::World::At::Title || World->at == rb::World::At::Menu || World->at == rb::World::At::Replay;
	Keys.up = Hit(EKeys::Up) || Hit(EKeys::Gamepad_DPad_Up) || (bMenu && Hit(EKeys::W));
	Keys.down = Hit(EKeys::Down) || Hit(EKeys::Gamepad_DPad_Down) || (bMenu && Hit(EKeys::S));
	Keys.left = Hit(EKeys::Left) || Hit(EKeys::Gamepad_DPad_Left) || (bMenu && Hit(EKeys::A));
	Keys.right = Hit(EKeys::Right) || Hit(EKeys::Gamepad_DPad_Right) || (bMenu && Hit(EKeys::D));
	Keys.ok = bMenu && (Hit(EKeys::Enter) || Hit(EKeys::SpaceBar) || Hit(EKeys::Gamepad_FaceButton_Bottom));
	Keys.back = Hit(EKeys::BackSpace) || (World->at != rb::World::At::Riding && Hit(EKeys::Gamepad_FaceButton_Right));
	Keys.menu = Hit(EKeys::Tab) || Hit(EKeys::Escape) || Hit(EKeys::Gamepad_Special_Right);
	Keys.replay = Hit(EKeys::R) || Hit(EKeys::Gamepad_Special_Left);
	Keys.photo = Hit(EKeys::P);
	Keys.sky = Hit(EKeys::G);
	Keys.nitro = Down(EKeys::E) || Down(EKeys::Gamepad_LeftThumbstick);
	Keys.slow = Down(EKeys::Q) || Down(EKeys::Gamepad_RightThumbstick);
	Keys.turn = Both(EKeys::D, EKeys::A) + Stick(EKeys::Gamepad_LeftX);
	Keys.tilt = Both(EKeys::W, EKeys::S) + Stick(EKeys::Gamepad_LeftY);
	Keys.zoom = Both(EKeys::Q, EKeys::E) - Stick(EKeys::Gamepad_RightY);
	if (World->at != rb::World::At::Riding) return;

	Controls.throttle = FMath::Max(Down(EKeys::W) || Down(EKeys::Up) ? 1.0 : 0.0, static_cast<double>(Player->GetInputAnalogKeyState(EKeys::Gamepad_RightTriggerAxis)));
	Controls.brake = FMath::Max(Down(EKeys::S) || Down(EKeys::Down) ? 1.0 : 0.0, static_cast<double>(Player->GetInputAnalogKeyState(EKeys::Gamepad_LeftTriggerAxis)));
	Controls.steer = (Down(EKeys::D) || Down(EKeys::Right) ? 1.0 : 0.0) - (Down(EKeys::A) || Down(EKeys::Left) ? 1.0 : 0.0) + Stick(EKeys::Gamepad_LeftX);
	Controls.weight = (Down(EKeys::SpaceBar) ? 1.0 : 0.0) - (Down(EKeys::LeftShift) || Down(EKeys::RightShift) ? 1.0 : 0.0) - Stick(EKeys::Gamepad_LeftY); // stick back lifts the front
	const FKey Tricks[8] = { EKeys::J, EKeys::K, EKeys::L, EKeys::H, EKeys::U, EKeys::I, EKeys::O, EKeys::Y };
	const FKey Buttons[4] = { EKeys::Gamepad_FaceButton_Left, EKeys::Gamepad_FaceButton_Top, EKeys::Gamepad_FaceButton_Right, EKeys::Gamepad_FaceButton_Bottom };
	const bool bOther = Down(EKeys::Gamepad_LeftShoulder);
	for (int32 Index = 0; Index < 8; ++Index) Controls.trick[Index] = Down(Tricks[Index]) || (Down(Buttons[Index % 4]) && (Index >= 4) == bOther);
	rb::RideGame& Game = World->game;
	if (Hit(EKeys::C) || Hit(EKeys::Gamepad_RightShoulder)) Game.view = static_cast<rb::View>((Game.view + 1) % rb::Views);
	if (Hit(EKeys::V)) Game.view = Game.view == rb::Eyes ? rb::Behind : rb::Eyes;
}

// Fingers on a phone; and in the menus the mouse, which is one more finger.
void ABikePawn::Fingers(rb::Controls& Controls, rb::Keys& Keys)
{
	APlayerController* Player = Cast<APlayerController>(GetController());
	if (!Player) return;
	int32 Wide = 0, High = 0;
	Player->GetViewportSize(Wide, High);
	if (Wide < 1 || High < 1) return;
	const bool bMenu = World->at == rb::World::At::Title || World->at == rb::World::At::Menu;
	std::vector<rb::Finger> Now;
	for (int32 Index = 0; Index < 5; ++Index)
	{
		float X = 0, Y = 0;
		bool bDown = false;
		Player->GetInputTouchState(static_cast<ETouchIndex::Type>(Index), X, Y, bDown);
		if (bDown) Now.push_back({ Index, static_cast<double>(X) / High, static_cast<double>(Y) / High });
	}
	Touch.tick(Now, static_cast<double>(Wide) / High, World->at == rb::World::At::Riding, Controls, Keys);
	if (bPointing != bMenu) { bPointing = bMenu; Player->SetShowMouseCursor(bMenu); }
	if (!bMenu) return;
	const ARearboundHUD* Screen = Cast<ARearboundHUD>(Player->GetHUD());
	if (!Screen) return;
	float X = 0, Y = 0;
	int32 Row = INDEX_NONE;
	if (Touch.tapped) Row = Screen->RowAt(static_cast<float>(Touch.tx * High), static_cast<float>(Touch.ty * High));
	else if (Player->WasInputKeyJustPressed(EKeys::LeftMouseButton) && Player->GetMousePosition(X, Y)) Row = Screen->RowAt(X, Y);
	if (Row != INDEX_NONE) World->press(Row);
	Keys.down |= Player->WasInputKeyJustPressed(EKeys::MouseScrollDown);
	Keys.up |= Player->WasInputKeyJustPressed(EKeys::MouseScrollUp);
}

void ABikePawn::Rumble(float Strength, float Seconds)
{
	if (APlayerController* Player = Cast<APlayerController>(GetController())) Player->PlayDynamicForceFeedback(FMath::Clamp(Strength, 0.f, 1.f), Seconds, true, true, true, true);
}

void ABikePawn::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	if (!World) return;
	rb::Controls Controls;
	rb::Keys Keys;
	ReadKeys(Controls, Keys);
	Fingers(Controls, Keys);
	SaidFor += DeltaSeconds;
	Clock += DeltaSeconds;
	World->tick(DeltaSeconds, Controls, Keys);
	for (const rb::Event& Event : World->events) Hear(Event);
	World->events.clear();
	Show();
	Noise();
	if (World->dirty && SaveIn <= 0) SaveIn = 2; // no more than every other second
	if (SaveIn > 0 && (SaveIn -= DeltaSeconds) <= 0) Store();
}

void ABikePawn::Hear(const rb::Event& Event)
{
	const FString Text = UTF8_TO_TCHAR(Event.text.c_str());
	const auto Worth = [&]() { return Event.value > 0 ? FString::Printf(TEXT("%s  +$%d"), *Text, FMath::RoundToInt32(Event.value)) : Text; };
	switch (Event.what)
	{
	case rb::Happened::Move: Say(Worth()); Play(TEXT("bell"), 0.35, FMath::Pow(2.0, FMath::Min(World->game.score.multiplier(), 13) / 12.0)); break;
	case rb::Happened::Paid: Say(Worth()); if (Event.value > 60) Play(TEXT("cash"), 0.5); if (Event.value > 400) Play(TEXT("cheer"), 0.6); break;
	case rb::Happened::Crash: Say(Event.value > 0 ? FString::Printf(TEXT("%s. Lost $%d"), *Text, FMath::RoundToInt32(Event.value)) : Text, true); Play(TEXT("crash"), 1); Rumble(1.f, 0.45f); break;
	case rb::Happened::FenderGone: Say(Text, true); Play(TEXT("thump"), 0.8, 1.4); break;
	case rb::Happened::Knock: Play(TEXT("tap"), 0.7); break;
	case rb::Happened::Landing: Play(TEXT("thump"), 0.35 + 0.6 * Event.value); Rumble(0.25f + 0.6f * static_cast<float>(Event.value), 0.16f); break;
	case rb::Happened::Thump: Play(TEXT("thump"), 0.2 + 0.7 * Event.value, 1.2); break;
	case rb::Happened::Boost: Play(TEXT("boost"), 0.8); Rumble(0.6f, 0.3f); break;
	case rb::Happened::Launch: Play(TEXT("whoosh"), 0.9); break;
	case rb::Happened::Swoosh: Play(TEXT("whoosh"), 0.6 * Event.value, 1.3); break;
	case rb::Happened::Pass: Play(TEXT("pass"), Event.value); Rumble(0.3f, 0.08f); break;
	case rb::Happened::Horn: Play(TEXT("horn"), 0.7 * Event.value); break;
	case rb::Happened::Coin: Play(TEXT("bell"), 0.3, 1.9); break;
	case rb::Happened::Thunder: Play(TEXT("thunder"), Event.value); break;
	case rb::Happened::Spotted: Say(Text, true); break;
	case rb::Happened::Busted: Say(FString::Printf(TEXT("Busted. Fined $%d"), FMath::RoundToInt32(Event.value)), true); break;
	case rb::Happened::Escaped: case rb::Happened::Wrecked: Say(Worth()); Play(TEXT("cash"), 0.6); break;
	case rb::Happened::Won: Say(Worth()); Play(TEXT("cheer"), 0.8); break;
	case rb::Happened::Lost: Say(Text, true); break;
	case rb::Happened::Daily: Say(Worth()); Play(TEXT("cash"), 0.7); break;
	case rb::Happened::Star: Say(Text); break;
	case rb::Happened::Flew: if (Event.landed.clean) Play(TEXT("woo"), 0.6); break;
	default: break;
	}
}

void ABikePawn::ShowFigure(FRearboundFigure& Figure, const rb::Figure& From, double Dark)
{
	if (Figure.bShown != From.on)
	{
		Figure.bShown = From.on;
		for (UStaticMeshComponent* Part : Figure.Parts) Part->SetVisibility(From.on);
		Figure.Rider->SetVisibility(From.on);
		for (UStaticMeshComponent* Thing : Figure.Gear) Thing->SetVisibility(From.on);
		Figure.Lamp->SetVisibility(From.on);
		Figure.Glow->SetVisibility(From.on);
	}
	if (!From.on) return;
	const int32 Kind = From.bike == 1 ? 1 : 0;
	if (Figure.Bike != Kind || Figure.Paint != From.look.paint)
	{
		const bool bOther = Figure.Bike != Kind;
		Figure.Bike = Kind;
		Figure.Paint = From.look.paint;
		for (int32 Index = 0; Index < Figure.Parts.Num(); ++Index)
		{
			UStaticMeshComponent* Part = Figure.Parts[Index];
			if (bOther) { Part->EmptyOverrideMaterials(); Part->SetStaticMesh(Stage->Mesh(*(FString(Kind ? TEXT("surron_") : TEXT("varg_")) + PartNames[Index]))); }
			for (int32 At = 0; At < Part->GetNumMaterials(); ++At)
			{
				const UMaterialInterface* Material = Part->GetMaterial(At);
				UMaterialInstanceDynamic* Paint = Cast<UMaterialInstanceDynamic>(Part->GetMaterial(At));
				if (!Paint && Material && Material->GetName().Contains(TEXT("bike_plain_colour_2"))) Paint = Part->CreateAndSetMaterialInstanceDynamic(At);
				if (Paint) Paint->SetVectorParameterValue(TEXT("Color"), Hex(Figure.Paint));
			}
		}
	}
	const bool bEyes = &Figure == &Figures[0] && World->at == rb::World::At::Riding && World->game.view == rb::Eyes && !World->game.crashed;
	if (!Figure.bDressed || Figure.Dye != From.look.dye || !(Figure.Wear == From.look.wear) || Figure.bEyes != bEyes) Dress(Figure, From.look, bEyes);
	for (int32 Index = 0; Index < Figure.Parts.Num(); ++Index) Figure.Parts[Index]->SetWorldTransform(ToUnreal(From.part[Index]));
	Figure.Parts.Last()->SetVisibility(From.fender);

	Figure.Rider->SetWorldTransform(ToUnreal(From.riderAt));
	const bool bBigHeads = World->get("heads") > 0 && World->stars() >= 5;
	for (int32 Bone = 0; Bone < BoneNames.Num(); ++Bone)
	{
		if (BoneNames[Bone].IsNone()) continue;
		const rb::Frame& Pose = From.pose.bone[Bone];
		const FQuat Turn = ToUnreal(Pose.turn);
		const FTransform& Start = BoneStarts[Bone];
		const double Big = bBigHeads && Bone == rb::Head ? 1.7 : 1.0;
		// Stouter or slighter, but no longer: the way from this bone to the next keeps its length, whichever of its own axes that is.
		const double Stout = rb::thick(From.look.wear.build, Bone);
		FVector Size(Bone == rb::Head ? Stout * Big : Stout);
		if (Bone != rb::Head && Stout != 1.0)
		{
			const int32 Next = Bone == rb::Torso ? static_cast<int32>(rb::Head) : FMath::Min(Bone + 1, static_cast<int32>(rb::Bones) - 1);
			const FVector Along = Start.GetRotation().UnrotateVector(ToUnreal(rb::boneRest(Next)) - ToUnreal(rb::boneRest(Bone)));
			const double X = FMath::Abs(Along.X), Y = FMath::Abs(Along.Y), Z = FMath::Abs(Along.Z);
			if (X >= Y && X >= Z) Size.X = 1; else if (Y >= Z) Size.Y = 1; else Size.Z = 1;
		}
		const FVector At = Turn.RotateVector((Start.GetLocation() - ToUnreal(rb::boneRest(Bone))) * Big) + ToUnreal(Pose.at);
		Figure.Rider->SetBoneTransformByName(BoneNames[Bone], FTransform(Turn * Start.GetRotation(), At, Start.GetScale3D() * Size), EBoneSpaces::ComponentSpace);
	}
	const FTransform OnHead = ToUnreal(From.riderAt * From.pose.bone[rb::Head]);
	const double Skull = rb::thick(From.look.wear.build, rb::Head) * (bBigHeads ? 1.7 : 1.0);
	const bool bSmaller = From.look.wear.hair != 0 && From.look.wear.hair != 4 && (From.look.wear.head == 1 || From.look.wear.head == 2); // hats are made for his own big hair
	for (int32 Index = 0; Index < Figure.Gear.Num(); ++Index) Figure.Gear[Index]->SetWorldTransform(FTransform(OnHead.GetRotation(), OnHead.GetLocation(), FVector(Skull * (Index == 0 && bSmaller ? 0.9 : 1.0))));
	const rb::Frame Lamp = From.part[3] * rb::Frame{ { 0, -0.1, -0.9 }, {} };
	Figure.Lamp->SetWorldLocationAndRotation(ToUnreal(Lamp.at), ToUnreal(From.part[0].turn.turn({ 0, -0.12, -1 })).Rotation());
	Figure.Lamp->SetIntensity(static_cast<float>(Dark * 2600));
	Figure.Glow->SetWorldLocation(ToUnreal(From.part[0].point({ 0, -0.2, -2.1 })));
	Figure.Glow->SetIntensity(From.boost ? 60.f : From.look.glow ? 5.f + 14.f * static_cast<float>(Dark) : 0.f);
	Figure.Glow->SetLightColor(From.boost ? FLinearColor(0.15f, 0.4f, 1) : Hex(From.look.glow));
}

// Colours his clothes and skin, and puts on his head what belongs there. Whatever would be in the way of his own eyes, or poke through a helmet, wears "fx_none".
void ABikePawn::Dress(FRearboundFigure& Figure, const rb::Look& Look, bool bEyes)
{
	const rb::Wear& Wear = Look.wear;
	Figure.bDressed = true;
	Figure.Dye = Look.dye;
	Figure.Wear = Wear;
	Figure.bEyes = bEyes;
	const auto Pick = [](const std::vector<rb::Item>& List, int Index) -> const rb::Item& { return List[static_cast<size_t>(FMath::Clamp(Index, 0, static_cast<int32>(List.size()) - 1))]; };
	const auto Dyed = [](uint32 Colour) { FLinearColor Out = Hex(Colour); Out.A = Colour ? 1.f : 0.f; return Out; };
	const uint32 Skin = Pick(rb::skins(), Wear.skin).colour, Lock = Pick(rb::locks(), Wear.locks).colour, Glove = Pick(rb::gloves(), Wear.gloves).colour, Shell = Pick(rb::shells(), Wear.shell).colour;
	const FString Hat(UTF8_TO_TCHAR(Pick(rb::heads(), Wear.head).key)), Hair(UTF8_TO_TCHAR(Pick(rb::hairs(), Wear.hair).key)), Face(UTF8_TO_TCHAR(Pick(rb::faces(), Wear.face).key));
	const bool bCovered = Hat == TEXT("helmet") || Hat == TEXT("cross"), bMask = Hat == TEXT("mask"), bBald = Hair == TEXT("bald");
	const FLinearColor Tone = Skin ? Hex(Skin) : FLinearColor(0.2f, 0.08f, 0.038f), Own = Lock ? Hex(Lock) * 0.45f : Hex(0x17181a);

	UMaterialInterface* Nothing = Stage->Material(TEXT("fx_none"));
	if (Nothing) Figure.Rider->EmptyOverrideMaterials();
	for (int32 At = 0; At < Figure.Rider->GetNumMaterials(); ++At)
	{
		const UMaterialInterface* Material = Figure.Rider->GetMaterial(At);
		if (!Material) continue;
		const FString Name = Material->GetName();
		const auto Is = [&Name](const TCHAR* What) { return Name.EndsWith(What); };
		const bool bHead = Is(TEXT("rider_head")), bHand = Is(TEXT("handR")) || Is(TEXT("handL"));
		const bool bOff = (bHead && (bCovered || bEyes)) || (Is(TEXT("rider_hair")) && (bEyes || !Hat.IsEmpty() || !Hair.IsEmpty())) || (Is(TEXT("studs")) && (bEyes || bCovered || bMask));
		if (bOff) { if (Nothing) Figure.Rider->SetMaterial(At, Nothing); continue; }
		const uint32 Cloth = Is(TEXT("hoodie")) || Is(TEXT("sleeves")) ? Look.dye : Is(TEXT("jeans")) ? Pick(rb::legs(), Wear.legs).colour : Is(TEXT("uppers")) ? Pick(rb::shoes(), Wear.shoes).colour : bHand ? Glove : 0;
		if (!Cloth && !bHead && !bHand) continue;
		UMaterialInstanceDynamic* Mine = Figure.Rider->CreateAndSetMaterialInstanceDynamic(At);
		if (!Mine) continue;
		if (!bHead) Mine->SetVectorParameterValue(TEXT("Dye"), Dyed(Cloth));
		if (!bHead && !bHand) continue;
		Mine->SetVectorParameterValue(TEXT("Tone"), Tone);
		Mine->SetScalarParameterValue(TEXT("Soft"), Skin ? 1.f - 0.45f * FMath::Min(1.f, Tone.G / 0.4f) : 1.f); // shading is softer on light skin
		if (!bHead) continue;
		Mine->SetVectorParameterValue(TEXT("Grown"), Own);
		Mine->SetVectorParameterValue(TEXT("Scalp"), bBald ? Tone * 0.74f : Own);
		Mine->SetScalarParameterValue(TEXT("Beard"), static_cast<float>(Wear.beard));
	}

	const FString Under = (Hat.IsEmpty() ? FString(TEXT("gear_hair_")) : FString(TEXT("gear_under_"))) + Hair;
	const FString Worn[3] = { Hat.IsEmpty() ? FString() : FString(TEXT("gear_")) + Hat, Hair.IsEmpty() || bCovered || bMask ? FString() : Under, Face.IsEmpty() || bCovered || (bMask && Face == TEXT("bandana")) ? FString() : FString(TEXT("gear_")) + Face };
	for (int32 Index = 0; Index < Figure.Gear.Num(); ++Index)
	{
		UStaticMeshComponent* Thing = Figure.Gear[Index];
		Thing->EmptyOverrideMaterials();
		Thing->SetStaticMesh(bEyes || Worn[Index].IsEmpty() ? nullptr : Stage->Mesh(*Worn[Index]));
		for (int32 At = 0; At < Thing->GetNumMaterials(); ++At)
		{
			const UMaterialInterface* Material = Thing->GetMaterial(At);
			const bool bCoat = Material && Material->GetName().EndsWith(TEXT("gear_coat")), bLocks = Material && Material->GetName().EndsWith(TEXT("gear_hair"));
			if (!bCoat && !bLocks) continue;
			if (UMaterialInstanceDynamic* Mine = Thing->CreateAndSetMaterialInstanceDynamic(At)) Mine->SetVectorParameterValue(TEXT("Color"), bCoat ? Hex(Shell) : Lock ? Hex(Lock) : Hex(0x141517));
		}
	}
}

void ABikePawn::ShowCars(double Dark)
{
	const rb::Scene& Scene = World->scene;
	int32 Lit = 0;
	for (int32 Index = 0; Index < Cars.Num(); ++Index)
	{
		const rb::CarShow& From = Scene.car[Index];
		FRearboundCar& Car = Cars[Index];
		Car.Body->SetVisibility(From.on);
		if (Car.Trailer) Car.Trailer->SetVisibility(From.on);
		if (Car.Siren) Car.Siren->SetVisibility(From.on && From.siren);
		if (!From.on) continue;
		Car.Body->SetWorldTransform(ToUnreal(From.at));
		if (Car.Trailer) Car.Trailer->SetWorldTransform(ToUnreal(From.tail));
		for (UMaterialInstanceDynamic* Brake : Car.Brakes) if (Brake) Brake->SetScalarParameterValue(TEXT("Glow"), From.braking ? 14.f : static_cast<float>(1 + 4 * Dark));
		if (Car.Siren)
		{
			const bool bRed = FMath::Fmod(Clock * 3.f, 1.f) < 0.5f, bBlink = FMath::Fmod(Clock * 12.f, 1.f) < 0.6f;
			const float Bright = From.siren && bBlink ? 1.f : 0.f;
			if (Car.Red) Car.Red->SetScalarParameterValue(TEXT("Glow"), bRed ? 40.f * Bright : 0.f);
			if (Car.Blue) Car.Blue->SetScalarParameterValue(TEXT("Glow"), bRed ? 0.f : 40.f * Bright);
			Car.Siren->SetWorldLocation(ToUnreal(From.at.point({ 0, 5.4, 0 })));
			Car.Siren->SetIntensity(900.f * Bright);
			Car.Siren->SetLightColor(bRed ? FLinearColor(1, 0.03f, 0.03f) : FLinearColor(0.05f, 0.15f, 1));
		}
		// Real headlights for the nearest ones once it gets dark.
		const rb::Vec Way = From.at.at - Scene.eye.at;
		if (Dark > 0.25 && Lit < CarLamps.Num() && Way.length() < 200)
		{
			USpotLightComponent* Lamp = CarLamps[Lit++];
			const rb::KindInfo& Info = rb::kindInfo(From.kind);
			Lamp->SetVisibility(true);
			Lamp->SetIntensity(static_cast<float>(Dark * 3200));
			Lamp->SetWorldLocationAndRotation(ToUnreal(From.at.point({ 0, 2.2, -(From.kind == rb::Semi ? 11.0 : Info.len) - 0.4 })), ToUnreal(From.at.turn.turn({ 0, -0.07, -1 })).Rotation());
		}
	}
	for (; Lit < CarLamps.Num(); ++Lit) CarLamps[Lit]->SetVisibility(false);
}

void ABikePawn::ShowGrains()
{
	const rb::Dust& Dust = World->dust;
	const FVector Eye = ToUnreal(World->scene.eye.at);
	const bool bLive = World->at != rb::World::At::Replay;
	// Sparks are little rods along the way they fly; smoke is a round picture that faces the camera.
	const auto Rod = [](const rb::Grain& Grain)
	{
		const FVector Way = ToUnreal(Grain.v);
		const double Long = FMath::Max(Grain.size * 2, Grain.v.length() * 0.016) * Scale / 100, Thin = Grain.size * Scale / 100;
		return FTransform(Way.Rotation().Quaternion(), ToUnreal(Grain.at), FVector(Long, Thin, Thin));
	};
	int32 Burning = 0;
	rb::Vec Middle;
	for (int32 Kind = 0; Kind < rb::GrainKinds; ++Kind)
	{
		UInstancedStaticMeshComponent* Many = Kind == rb::Streak ? Streaks : Puffs;
		TArray<FTransform> Places;
		Places.Reserve(rb::Dust::Most[Kind]);
		for (int32 Index = 0; Index < rb::Dust::Most[Kind]; ++Index)
		{
			const rb::Grain& Grain = Dust.grains[Kind][Index];
			if (Grain.life <= 0 || !bLive) { Places.Add(Nowhere); continue; }
			const FVector At = ToUnreal(Grain.at);
			Places.Add(Kind == rb::Streak ? Rod(Grain) : FTransform(FRotationMatrix::MakeFromZ(Eye - At).ToQuat(), At, FVector(Grain.size * 2 * Scale / 100)));
			const float Left = static_cast<float>(1 - Grain.age / Grain.life);
			const float Data[4] = { Grain.r, Grain.g, Grain.b, Grain.a * (Kind == rb::Streak ? Left : FMath::Min(1.f, (1 - Left) * 6) * Left) };
			for (int32 Which = 0; Which < 4; ++Which) Many->SetCustomDataValue(Index, Which, Data[Which], false);
			if (Kind == rb::Streak) { ++Burning; Middle += Grain.at; }
		}
		Many->BatchUpdateInstancesTransforms(0, Places, true, true, true);
	}
	SparkLight->SetVisibility(Burning > 6);
	if (Burning > 6)
	{
		SparkLight->SetWorldLocation(ToUnreal(Middle * (1.0 / Burning) + rb::Vec{ 0, 0.4, 0 }));
		SparkLight->SetIntensity(FMath::Min(Burning, 60) * 0.5f * FMath::FRandRange(0.6f, 1.f));
		SparkLight->SetLightColor(World->game.boosting() ? FLinearColor(0.2f, 0.45f, 1) : FLinearColor(1, 0.5f, 0.15f));
	}

	const bool bRains = World->sky.rain > 0.02;
	if (bRains || bRained)
	{
		TArray<FTransform> Places;
		Places.Reserve(rb::Dust::Drops);
		for (int32 Index = 0; Index < rb::Dust::Drops; ++Index)
		{
			const rb::Grain Drop = rb::Dust::drop(Index, World->scene.eye.at, World->clock, World->sky.rain);
			Places.Add(Drop.life > 0 ? Rod(Drop) : Nowhere);
		}
		Rain->BatchUpdateInstancesTransforms(0, Places, true, true, true);
		bRained = bRains;
	}

	for (LaidShown = FMath::Max(LaidShown, Dust.laid - rb::Dust::Marks); LaidShown < Dust.laid; ++LaidShown)
	{
		const int32 Index = LaidShown % rb::Dust::Marks;
		const rb::Mark& Mark = Dust.marks[Index];
		Marks->SetCustomDataValue(Index, 0, static_cast<float>(Mark.dark), false);
		Marks->UpdateInstanceTransform(Index, FTransform(ToUnreal(rb::Quat::about({ 0, 1, 0 }, Mark.yaw)), ToUnreal(Mark.at), FVector(Mark.wide * Scale / 100, 0.75 * Scale / 100, 1)), true, true, true);
	}

	TArray<FTransform> Near;
	const double Spin = Clock * 2.6;
	for (const rb::Coin& Coin : World->coins)
	{
		const double Ahead = rb::gap(World->game.d, Coin.d);
		if (Coin.away > 0 || Ahead < -20 || Ahead > 420 || Near.Num() >= CoinsShown) continue;
		const rb::Place Place = rb::placeAt(Coin.d);
		const rb::Vec At{ Place.x + Coin.x * FMath::Cos(Place.yaw), Coin.y, Place.z - Coin.x * FMath::Sin(Place.yaw) };
		const rb::Quat Turn = rb::Quat::about({ 0, 1, 0 }, Spin + Coin.d) * rb::Quat::about({ 1, 0, 0 }, 1.5707963);
		Near.Add(FTransform(ToUnreal(Turn), ToUnreal(At), FVector(1.5 * Scale / 100, 1.5 * Scale / 100, 0.16 * Scale / 100)));
	}
	while (Near.Num() < CoinsShown) Near.Add(Nowhere);
	Coins->BatchUpdateInstancesTransforms(0, Near, true, true, true);

	for (int32 Index = 0; Index < Gates.Num(); ++Index)
	{
		const bool bThere = World->run && World->run->gate + Index < static_cast<int32>(World->run->job->gates.size());
		Gates[Index]->SetVisibility(bThere);
		if (!bThere) continue;
		const bool bRace = World->run->job->gates.size() == 1; // the finish goes from side to side
		Gates[Index]->SetWorldTransform(FTransform(FQuat(0, 0, 0, 1), ToUnreal(World->gateAt(World->run->gate + Index) + rb::Vec{ 0, 15, 0 }), FVector((bRace ? 60 : 9) * Scale / 100, (bRace ? 60 : 9) * Scale / 100, 30 * Scale / 100)));
	}
}

void ABikePawn::Show()
{
	const rb::Scene& Scene = World->scene;
	const double Dark = World->sky.dark;
	SetActorLocation(ToUnreal(Scene.him.part[0].at));
	ShowFigure(Figures[0], Scene.him, Dark);
	for (int32 Index = 0; Index < rb::MostMates; ++Index) ShowFigure(Figures[Index + 1], Scene.mate[Index], Dark);
	ShowCars(Dark);
	ShowGrains();
	Sky->Show(World->sky);

	const FVector Eye = ToUnreal(Scene.eye.at), Ahead = ToUnreal(Scene.eye.to) - Eye;
	FRotator Look = Ahead.Rotation();
	Look.Roll = -FMath::RadiansToDegrees(Scene.eye.roll);
	Camera->SetWorldLocationAndRotation(Eye, Look);
	int32 Wide = 16, High = 9;
	if (const APlayerController* Player = Cast<APlayerController>(GetController())) Player->GetViewportSize(Wide, High);
	// The game's angle is up and down, Unreal's is from side to side.
	Camera->SetFieldOfView(FMath::Clamp(FMath::RadiansToDegrees(2 * FMath::Atan(FMath::Tan(FMath::DegreesToRadians(Scene.eye.fov) / 2) * Wide / FMath::Max(High, 1))), 10.0, 150.0));
	// A real lens, sharp on him, for photos, replays and the title.
	const bool bLens = World->at == rb::World::At::Photo || World->at == rb::World::At::Replay || World->at == rb::World::At::Title;
	FPostProcessSettings& Lens = Camera->PostProcessSettings;
	Lens.bOverride_DepthOfFieldFocalDistance = Lens.bOverride_DepthOfFieldFstop = bLens;
	Lens.DepthOfFieldFocalDistance = static_cast<float>(Ahead.Size());
	Lens.DepthOfFieldFstop = 1.8f;
	// Speed is felt at the edges: they blur, split into colours and darken, most of all on nitro.
	const float Rush = World->at == rb::World::At::Riding && !World->game.set.calm ? static_cast<float>(FMath::Clamp(World->game.ride.S.speed / 150.0 - 0.3, 0.0, 0.7) + World->game.nitro * 0.6) : 0.f, Held = World->game.slow < 1 ? 1.f : 0.f;
	Lens.bOverride_SceneFringeIntensity = Lens.bOverride_VignetteIntensity = Lens.bOverride_MotionBlurAmount = true;
	Lens.SceneFringeIntensity = 0.12f + 1.6f * Rush + 0.8f * Held;
	Lens.VignetteIntensity = 0.32f + 0.3f * Rush + 0.3f * Held;
	Lens.MotionBlurAmount = 0.35f + 0.35f * Rush;
}

void ABikePawn::Loop(const TCHAR* SoundName, double Volume, double Pitch, const TCHAR* Key)
{
	const FName Name(Key ? Key : SoundName);
	TObjectPtr<UAudioComponent>* Found = Loops.Find(Name);
	if (!Found)
	{
		USoundBase* Sound = Stage->Sound(SoundName);
		if (!Sound || Volume <= 0.001) return;
		UAudioComponent* Made = NewObject<UAudioComponent>(this);
		Made->SetupAttachment(RootComponent);
		Made->bAutoDestroy = false;
		Made->bAllowSpatialization = false;
		Made->SetSound(Sound);
		Made->RegisterComponent();
		Found = &Loops.Add(Name, Made);
	}
	UAudioComponent* Player = *Found;
	if (Volume > 0.001 && !Player->IsPlaying()) Player->Play();
	Player->SetVolumeMultiplier(FMath::Max(static_cast<float>(Volume), 0.0011f));
	Player->SetPitchMultiplier(FMath::Clamp(static_cast<float>(Pitch), 0.2f, 4.f));
	if (Volume <= 0.001 && Player->IsPlaying()) Player->Stop();
}

void ABikePawn::Play(const TCHAR* SoundName, double Volume, double Pitch)
{
	USoundBase* Sound = Stage->Sound(SoundName);
	int32 Takes = 0;
	while (!Sound && Takes < 8 && Stage->Sound(*FString::Printf(TEXT("%s_%d"), SoundName, Takes))) ++Takes;
	if (Takes > 0) Sound = Stage->Sound(*FString::Printf(TEXT("%s_%d"), SoundName, FMath::RandRange(0, Takes - 1)));
	if (Sound && Volume > 0.01) UGameplayStatics::PlaySound2D(this, Sound, static_cast<float>(Volume), static_cast<float>(Pitch));
}

// The two recordings of the motor are an octave apart and change places on the way up.
void ABikePawn::Noise()
{
	const rb::RideGame& Game = World->game;
	const rb::RideState& Ride = Game.ride.S;
	const bool bPlaying = World->at == rb::World::At::Riding, bTitle = World->at == rb::World::At::Title;
	const double On = bPlaying && !Game.crashed ? 1 : 0, Slow = Game.pace(), Spin = FMath::Abs(Ride.rearSpin * rb::Units), Speed = Ride.speed, Gas = Game.input.throttle, Down = Ride.air > 0 ? 0 : On;
	const double Whine = Game.set.bike == 1 ? 1.35 : 1, Rate = (6 + Spin * FMath::Pow(Whine, 0.6)) / 26 * (0.55 + 0.45 * Slow), Over = FMath::Clamp((Spin - 22) / 26, 0.0, 1.0) * UE_DOUBLE_PI / 2, Load = On * (0.3 + 0.54 * Gas) * FMath::Min(1.0, 0.25 + Spin / 10 + Gas);
	Loop(TEXT("motor-low"), Load * FMath::Cos(Over), Rate);
	Loop(TEXT("motor-high"), Load * FMath::Sin(Over), Rate / 2 * (1 + 0.12 * Game.nitro));
	Loop(TEXT("road"), Down * 0.3 * FMath::Clamp(Speed / 75, 0.0, 1.0), 0.75 + Speed / 170);
	Loop(TEXT("wind"), On * 0.62 * FMath::Clamp(FMath::Square(Speed / 105), 0.0, 1.0), 0.8 + Speed / 350);
	Loop(TEXT("skid"), Speed > 3 ? Down * 0.8 * FMath::Min(0.9, FMath::Max3(Ride.slip, Ride.skid, Ride.slide * 1.6)) : 0, 0.88 + Speed / 500);
	Loop(TEXT("scrape"), Ride.scraping ? On * (0.35 + FMath::Min(0.35, Speed / 140)) : 0, 0.82 + Speed / 220);
	Loop(TEXT("palm"), On * Game.input.palm * (0.28 + FMath::Min(0.35, Speed / 170)), 0.75 + Speed / 160);
	Loop(TEXT("city"), 0.16, 1);
	Loop(TEXT("rain"), 0.5 * World->sky.rain, 1);

	double Beside = 0, Turning = 0, Siren = 0; // the nearest friend's motor, and the police
	const auto Listen = [&](const rb::Mate& Mate) { const double Close = Mate.on ? FMath::Clamp(1 - FMath::Abs(rb::gap(Game.d, Mate.game.d)) / 70, 0.0, 1.0) : 0; if (Close > Beside) { Beside = Close; Turning = FMath::Abs(Mate.game.ride.S.rearSpin * rb::Units); } };
	for (const auto& Mate : World->mates) Listen(*Mate);
	if (World->rival) Listen(*World->rival);
	Loop(TEXT("motor-low"), bPlaying ? 0.26 * Beside : 0, (6 + Turning) / 30, TEXT("motor-mate"));
	for (const rb::Car& Car : Game.cars) if (Car.on && Car.chase > 0) Siren = FMath::Max(Siren, FMath::Clamp(1.1 - FMath::Abs(rb::gap(Game.d, Car.d)) / 260, 0.0, 1.0));
	Loop(TEXT("siren"), bPlaying ? 0.4 * Siren : 0, 1);
	const bool bPush = Game.nitro > 0.4;
	if (bPush && !bPushing) Play(TEXT("boost"), 0.7, 1.25);
	bPushing = bPush;

	// A song for the hour.
	const TCHAR* const Songs[] = { TEXT("sunset"), TEXT("phonk"), TEXT("trap") };
	const int32 Song = World->sky.dark > 0.8 || World->sky.rain > 0.5 ? 2 : World->sky.high < 14 ? 0 : 1;
	for (int32 Index = 0; Index < 3; ++Index) Loop(Songs[Index], World->music() && Index == Song ? (bTitle ? 0.4 : bPlaying ? 0.32 : 0.2) : 0, 1);
}
