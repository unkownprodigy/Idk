#include "BikePawn.h"
#include "Camera/CameraComponent.h"
#include "Components/AudioComponent.h"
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
#include "ReferenceSkeleton.h"
#include "RearboundGameMode.h"
#include "RearboundStage.h"
#include "Sound/SoundBase.h"

namespace
{
	// The game has y up, 3 units to a metre and -z forward. Unreal's glTF importer puts x, y, z at X, Z, Y in centimetres, and so does this.
	constexpr double Scale = 100.0 / rb::Units;
	FVector ToUnreal(const rb::Vec& V) { return FVector(V.x, V.z, V.y) * Scale; }
	FQuat ToUnreal(const rb::Quat& Q) { return FQuat(-Q.x, -Q.z, -Q.y, Q.w); }
	FTransform ToUnreal(const rb::Frame& F) { return FTransform(ToUnreal(F.turn), ToUnreal(F.at)); }
	const TCHAR* const Slot = TEXT("Rearbound");
	const TCHAR* const PartNames[] = { TEXT("body"), TEXT("rear"), TEXT("front"), TEXT("turn"), TEXT("fender") };
	const TCHAR* const CarNames[] = { TEXT("car_sedan"), TEXT("car_hatch"), TEXT("car_suv"), TEXT("car_pickup"), TEXT("car_van"), TEXT("car_box"), TEXT("car_semi") };
	const FColor Paints[] = { FColor(233, 232, 228), FColor(13, 14, 16), FColor(58, 61, 66), FColor(159, 163, 166), FColor(27, 44, 74), FColor(110, 18, 22), FColor(36, 68, 122), FColor(201, 199, 191), FColor(75, 74, 66), FColor(23, 25, 28), FColor(168, 34, 28), FColor(47, 66, 56) };
}

ABikePawn::ABikePawn()
{
	PrimaryActorTick.bCanEverTick = true;
	RootComponent = CreateDefaultSubobject<USceneComponent>(TEXT("Root"));
	Camera = CreateDefaultSubobject<UCameraComponent>(TEXT("Camera"));
	Camera->SetupAttachment(RootComponent);
	Camera->SetUsingAbsoluteLocation(true);
	Camera->SetUsingAbsoluteRotation(true);
	HeadLamp = CreateDefaultSubobject<USpotLightComponent>(TEXT("HeadLamp"));
	HeadLamp->SetupAttachment(RootComponent);
	HeadLamp->SetUsingAbsoluteLocation(true);
	HeadLamp->SetUsingAbsoluteRotation(true);
	HeadLamp->SetMobility(EComponentMobility::Movable);
	HeadLamp->SetInnerConeAngle(12.f);
	HeadLamp->SetOuterConeAngle(34.f);
	HeadLamp->SetAttenuationRadius(6000.f);
	bUseControllerRotationYaw = false;
}

UStaticMeshComponent* ABikePawn::AddPart(const TCHAR* MeshName)
{
	UStaticMeshComponent* Part = NewObject<UStaticMeshComponent>(this);
	Part->SetMobility(EComponentMobility::Movable);
	Part->SetupAttachment(RootComponent);
	Part->SetUsingAbsoluteLocation(true);
	Part->SetUsingAbsoluteRotation(true);
	Part->SetCollisionEnabled(ECollisionEnabled::NoCollision); // rb::RideGame does its own
	Part->SetStaticMesh(Stage && MeshName ? Stage->Mesh(MeshName) : nullptr);
	Part->RegisterComponent();
	return Part;
}

void ABikePawn::BeginPlay()
{
	Super::BeginPlay();
	for (TActorIterator<ARearboundStage> It(GetWorld()); It; ++It) { Stage = *It; break; }
	if (!Stage || !Stage->Rider || !Stage->Mesh(TEXT("varg_body")))
	{
		Missing = TEXT("Rearbound: run the setup first (see unreal/README.md, step 4), then open the map /Rearbound/Maps/Highway.");
		UE_LOG(LogTemp, Error, TEXT("%s"), *Missing);
		return;
	}
	Save = Cast<URearboundSave>(UGameplayStatics::LoadGameFromSlot(Slot, 0));
	if (!Save) Save = Cast<URearboundSave>(UGameplayStatics::CreateSaveGameObject(URearboundSave::StaticClass()));
	rb::Settings Settings;
	Settings.bike = FMath::Clamp(Save->Bike, 0, 2);
	Settings.motor = FMath::Clamp(Save->Motor, 0, 3);
	Settings.help = Save->bHelp;
	Game = MakeShared<rb::RideGame>(Settings);
	Game->cash = Save->Cash;
	Game->best = Save->Best;
	Game->view = static_cast<rb::View>(FMath::Clamp(Save->View, 0, static_cast<int32>(rb::Views) - 1));

	for (int32 Index = 0; Index < UE_ARRAY_COUNT(PartNames); ++Index) Parts.Add(AddPart(nullptr));
	Dress();

	// The rider. Each bone is moved by how far the game has carried it from where it starts, so it does not matter how the importer turned the bones.
	Rider = NewObject<UPoseableMeshComponent>(this);
	Rider->SetMobility(EComponentMobility::Movable);
	Rider->SetupAttachment(RootComponent);
	Rider->SetUsingAbsoluteLocation(true);
	Rider->SetUsingAbsoluteRotation(true);
	Rider->SetCollisionEnabled(ECollisionEnabled::NoCollision);
	Rider->SetSkinnedAssetAndUpdate(Stage->Rider.Get());
	Rider->SetBoundsScale(3.f);
	Rider->RegisterComponent();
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

	for (int32 Index = 0; Index < static_cast<int32>(Game->cars.size()); ++Index)
	{
		const rb::Car& Car = Game->cars[Index];
		UStaticMeshComponent* Body = AddPart(CarNames[Car.kind]);
		UStaticMeshComponent* Trailer = Car.kind == rb::Semi ? AddPart(TEXT("car_trailer")) : nullptr;
		UMaterialInstanceDynamic* Tail = nullptr;
		for (UStaticMeshComponent* Part : { Body, Trailer })
		{
			if (!Part) continue;
			for (int32 Slot_ = 0; Slot_ < Part->GetNumMaterials(); ++Slot_)
			{
				const UMaterialInterface* Material = Part->GetMaterial(Slot_);
				if (!Material) continue;
				if (Material->GetName().Contains(TEXT("car_body")))
				{
					if (UMaterialInstanceDynamic* Paint = Part->CreateAndSetMaterialInstanceDynamic(Slot_)) Paint->SetVectorParameterValue(TEXT("Color"), Car.kind >= rb::Van ? FLinearColor(0.8f, 0.8f, 0.78f) : FLinearColor(Paints[(Index * 7 + 3) % UE_ARRAY_COUNT(Paints)]));
				}
				else if (Material->GetName().Contains(TEXT("car_lamp1"))) Tail = Part->CreateAndSetMaterialInstanceDynamic(Slot_);
			}
		}
		Cars.Add(Body);
		Trailers.Add(Trailer);
		TailLamps.Add(Tail);
	}
	HeadLamp->SetIntensityUnits(ELightUnits::Candelas);
	HeadLamp->SetIntensity(Stage->Dark * 2600.f);
	HeadLamp->SetVisibility(Stage->Dark > 0.05f);
	if (APlayerController* Player = Cast<APlayerController>(GetController())) Player->SetInputMode(FInputModeGameOnly());
	Show();
}

void ABikePawn::EndPlay(const EEndPlayReason::Type Reason)
{
	Store();
	Super::EndPlay(Reason);
}

// Puts the chosen bike's shapes on.
void ABikePawn::Dress()
{
	const FString Kind = Game->set.bike == 1 ? TEXT("surron_") : TEXT("varg_");
	for (int32 Index = 0; Index < Parts.Num(); ++Index) Parts[Index]->SetStaticMesh(Stage->Mesh(*(Kind + PartNames[Index])));
}

void ABikePawn::Store()
{
	if (!Game || !Save) return;
	Save->Cash = Game->cash;
	Save->Best = Game->best;
	Save->Bike = Game->set.bike;
	Save->Motor = Game->set.motor;
	Save->View = Game->view;
	Save->bHelp = Game->set.help;
	UGameplayStatics::SaveGameToSlot(Save, Slot, 0);
}

void ABikePawn::Say(const FString& What, bool bLoud) { Said = What; SaidFor = 0; bSaidLoud = bLoud; }

void ABikePawn::ReadKeys(rb::Controls& Controls)
{
	const APlayerController* Player = Cast<APlayerController>(GetController());
	if (!Player) return;
	const auto Down = [Player](const FKey& Key) { return Player->IsInputKeyDown(Key); };
	const auto Hit = [Player](const FKey& Key) { return Player->WasInputKeyJustPressed(Key); };
	const auto Stick = [Player](const FKey& Key) { const double Value = Player->GetInputAnalogKeyState(Key), Size = FMath::Abs(Value); return Size < 0.15 ? 0.0 : FMath::Sign(Value) * (Size - 0.15) / 0.85; };
	Controls.throttle = FMath::Max(Down(EKeys::W) || Down(EKeys::Up) ? 1.0 : 0.0, static_cast<double>(Player->GetInputAnalogKeyState(EKeys::Gamepad_RightTriggerAxis)));
	Controls.brake = FMath::Max(Down(EKeys::S) || Down(EKeys::Down) ? 1.0 : 0.0, static_cast<double>(Player->GetInputAnalogKeyState(EKeys::Gamepad_LeftTriggerAxis)));
	Controls.steer = (Down(EKeys::D) || Down(EKeys::Right) ? 1.0 : 0.0) - (Down(EKeys::A) || Down(EKeys::Left) ? 1.0 : 0.0) + Stick(EKeys::Gamepad_LeftX);
	Controls.weight = (Down(EKeys::SpaceBar) ? 1.0 : 0.0) - (Down(EKeys::LeftShift) || Down(EKeys::RightShift) ? 1.0 : 0.0) - Stick(EKeys::Gamepad_LeftY); // stick back lifts the front
	const FKey Keys[8] = { EKeys::J, EKeys::K, EKeys::L, EKeys::H, EKeys::U, EKeys::I, EKeys::O, EKeys::Y };
	const FKey Buttons[4] = { EKeys::Gamepad_FaceButton_Left, EKeys::Gamepad_FaceButton_Top, EKeys::Gamepad_FaceButton_Right, EKeys::Gamepad_FaceButton_Bottom };
	const bool bOther = Down(EKeys::Gamepad_LeftShoulder);
	for (int32 Index = 0; Index < 8; ++Index) Controls.trick[Index] = Down(Keys[Index]) || (Down(Buttons[Index % 4]) && (Index >= 4) == bOther);

	if (Hit(EKeys::C) || Hit(EKeys::Gamepad_RightShoulder)) Game->view = static_cast<rb::View>((Game->view + 1) % rb::Views);
	if (Hit(EKeys::V)) Game->view = Game->view == rb::Eyes ? rb::Behind : rb::Eyes;
	if (Hit(EKeys::T)) { Game->set.help = !Game->set.help; Say(Game->set.help ? TEXT("Riding help on") : TEXT("Riding help off")); }
	if (Hit(EKeys::M)) { Save->bMusic = !Save->bMusic; Say(Save->bMusic ? TEXT("Music on") : TEXT("Music off")); }
	const bool bBike = Hit(EKeys::B), bMotor = Hit(EKeys::N);
	if (bBike || bMotor)
	{
		rb::Settings Settings = Game->set;
		if (bBike) Settings.bike = (Settings.bike + 1) % 3; else Settings.motor = (Settings.motor + 1) % 4;
		Game->choose(Settings);
		Dress();
		Say(FString(UTF8_TO_TCHAR(rb::bikes()[Settings.bike].name)) + TEXT(", ") + UTF8_TO_TCHAR(Game->motor().name));
		Store();
	}
}

void ABikePawn::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	if (!Game) return;
	rb::Controls Controls;
	ReadKeys(Controls);
	Riding += DeltaSeconds;
	SaidFor += DeltaSeconds;
	Game->tick(DeltaSeconds, Controls);
	for (const rb::Event& Event : Game->events) Hear(Event);
	Game->events.clear();
	Show();
	Noise();
	if (SaveIn > 0 && (SaveIn -= DeltaSeconds) <= 0) Store();
}

void ABikePawn::Hear(const rb::Event& Event)
{
	const FString Text = UTF8_TO_TCHAR(Event.text.c_str());
	switch (Event.what)
	{
	case rb::Happened::Move: Say(FString::Printf(TEXT("%s  +$%d"), *Text, FMath::RoundToInt(Event.value))); Play(TEXT("bell"), 0.35, FMath::Pow(2.0, FMath::Min(Game->score.multiplier(), 13) / 12.0)); break;
	case rb::Happened::Paid: Say(FString::Printf(TEXT("%s  +$%d"), *Text, FMath::RoundToInt(Event.value))); if (Event.value > 60) Play(TEXT("cash"), 0.5); SaveIn = 1; break;
	case rb::Happened::Crash: Say(Event.value > 0 ? FString::Printf(TEXT("%s. Lost $%d"), *Text, FMath::RoundToInt(Event.value)) : Text, true); Play(TEXT("crash"), 1); break;
	case rb::Happened::FenderGone: Say(Text, true); Play(TEXT("thump"), 0.8, 1.4); break;
	case rb::Happened::Knock: Play(TEXT("tap"), 0.7); break;
	case rb::Happened::Landing: Play(TEXT("thump"), 0.35 + 0.6 * Event.value); break;
	case rb::Happened::Thump: Play(TEXT("thump"), 0.2 + 0.7 * Event.value, 1.2); break;
	case rb::Happened::Boost: Play(TEXT("boost"), 0.8); break;
	case rb::Happened::Launch: Play(TEXT("whoosh"), 0.9); break;
	case rb::Happened::Swoosh: Play(TEXT("whoosh"), 0.6 * Event.value, 1.3); break;
	case rb::Happened::Pass: Play(TEXT("pass"), Event.value); break;
	case rb::Happened::Horn: Play(TEXT("horn"), 0.7 * Event.value); break;
	default: break;
	}
}

void ABikePawn::Show()
{
	const rb::Frame* const Frames[] = { &Game->bikeAt, &Game->rearAt, &Game->frontAt, &Game->barsAt, &Game->fenderAt };
	SetActorLocation(ToUnreal(Game->bikeAt.at));
	for (int32 Index = 0; Index < Parts.Num(); ++Index) Parts[Index]->SetWorldTransform(ToUnreal(*Frames[Index]));
	Parts.Last()->SetVisibility(Game->fender > 0);

	Rider->SetWorldTransform(ToUnreal(Game->riderAt));
	for (int32 Bone = 0; Bone < BoneNames.Num(); ++Bone)
	{
		if (BoneNames[Bone].IsNone()) continue;
		const rb::Frame& Pose = Game->rider.bone[Bone];
		const FQuat Turn = ToUnreal(Pose.turn);
		const FTransform& Start = BoneStarts[Bone];
		const FVector At = Turn.RotateVector(Start.GetLocation() - ToUnreal(rb::boneRest(Bone))) + ToUnreal(Pose.at);
		Rider->SetBoneTransformByName(BoneNames[Bone], FTransform(Turn * Start.GetRotation(), At, Start.GetScale3D()), EBoneSpaces::ComponentSpace);
	}

	for (int32 Index = 0; Index < Cars.Num(); ++Index)
	{
		const rb::Car& Car = Game->cars[Index];
		Cars[Index]->SetVisibility(Car.on);
		if (Trailers[Index]) Trailers[Index]->SetVisibility(Car.on);
		if (!Car.on) continue;
		Cars[Index]->SetWorldTransform(ToUnreal(Game->carAt(Car, Car.kind == rb::Semi ? 18.4 : 0)));
		if (Trailers[Index]) Trailers[Index]->SetWorldTransform(ToUnreal(Game->carAt(Car, -6.9)));
		if (TailLamps[Index]) TailLamps[Index]->SetScalarParameterValue(TEXT("Glow"), Car.braking ? 14.f : 1.f + 4.f * Stage->Dark);
	}

	const FVector Eye = ToUnreal(Game->eye.at), Ahead = ToUnreal(Game->eye.to) - Eye;
	FRotator Look = Ahead.Rotation();
	Look.Roll = -FMath::RadiansToDegrees(Game->eye.roll);
	Camera->SetWorldLocationAndRotation(Eye, Look);
	int32 Wide = 16, High = 9;
	if (const APlayerController* Player = Cast<APlayerController>(GetController())) Player->GetViewportSize(Wide, High);
	// The game's angle is up and down, Unreal's is from side to side.
	Camera->SetFieldOfView(FMath::Clamp(FMath::RadiansToDegrees(2 * FMath::Atan(FMath::Tan(FMath::DegreesToRadians(Game->eye.fov) / 2) * Wide / FMath::Max(High, 1))), 20.0, 150.0));
	const rb::Frame Lamp = Game->barsAt * rb::Frame{ { 0, -0.1, -0.9 }, {} };
	const rb::Vec Beam = Game->bikeAt.turn.turn({ 0, -0.12, -1 });
	HeadLamp->SetWorldLocationAndRotation(ToUnreal(Lamp.at), ToUnreal(Beam).Rotation());
}

void ABikePawn::Loop(const TCHAR* SoundName, double Volume, double Pitch)
{
	const FName Name(SoundName);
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
	const rb::RideState& Ride = Game->ride.S;
	const double On = Game->crashed ? 0 : 1, Spin = FMath::Abs(Ride.rearSpin * rb::Units), Speed = Ride.speed, Gas = Game->input.throttle, Down = Ride.air > 0 ? 0 : On;
	const double Whine = Game->set.bike == 1 ? 1.35 : 1, Rate = (6 + Spin * FMath::Pow(Whine, 0.6)) / 26, Over = FMath::Clamp((Spin - 22) / 26, 0.0, 1.0) * UE_DOUBLE_PI / 2, Load = On * (0.3 + 0.54 * Gas) * FMath::Min(1.0, 0.25 + Spin / 10 + Gas);
	Loop(TEXT("motor-low"), Load * FMath::Cos(Over), Rate);
	Loop(TEXT("motor-high"), Load * FMath::Sin(Over), Rate / 2);
	Loop(TEXT("road"), Down * 0.3 * FMath::Clamp(Speed / 75, 0.0, 1.0), 0.75 + Speed / 170);
	Loop(TEXT("wind"), On * 0.62 * FMath::Clamp(FMath::Square(Speed / 105), 0.0, 1.0), 0.8 + Speed / 350);
	Loop(TEXT("skid"), Speed > 3 ? Down * 0.8 * FMath::Min(0.9, FMath::Max3(Ride.slip, Ride.skid, Ride.slide * 1.6)) : 0, 0.88 + Speed / 500);
	Loop(TEXT("scrape"), Ride.scraping ? On * (0.35 + FMath::Min(0.35, Speed / 140)) : 0, 0.82 + Speed / 220);
	Loop(TEXT("palm"), On * Game->input.palm * (0.28 + FMath::Min(0.35, Speed / 170)), 0.75 + Speed / 160);
	Loop(TEXT("city"), 0.16, 1);
	Loop(TEXT("phonk"), Save->bMusic ? 0.32 : 0, 1);
}
