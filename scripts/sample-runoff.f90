! Exercise only the v5.2.1 surface-water partition at a prescribed uniform state.
program sample_runoff
 use Machine
 use NoahmpVarType
 use RunoffSurfaceTopModelGrdMod
 use RunoffSurfaceTopModelEquiMod
 use RunoffSurfaceFreeDrainMod
 use RunoffSurfaceBatsMod
 use RunoffSurfaceTopModelMmfMod
 use RunoffSurfaceVicMod
 use RunoffSurfaceXinAnJiangMod
 use RunoffSurfaceDynamicVicMod
 implicit none
 type(noahmp_type) :: col
 real(kind=kind_noahmp) :: sat,wilt,fc,ks,diff,b,ax,bx,xx,bv,bd,bbv,fs,kref,dkref,rate,wet,z,acc
 real(kind=kind_noahmp),parameter :: dt=1800.0
 integer :: status,run
 associate(d=>col%config%domain,p=>col%water%param,s=>col%water%state,f=>col%water%flux)
 d%NumSoilLayer=4
 d%FlagUrban=.false.
 d%DepthSoilLayer=[-0.1,-0.4,-1.0,-2.0]
 d%ThicknessSnowSoilLayer=[0.1,0.3,0.6,1.0]
 col%config%nmlist%OptDynVicInfiltration=1
 allocate(s%SoilMoisture(4),s%SoilLiqWater(4),s%SoilIce(4),s%SoilImpervFrac(4))
 allocate(p%SoilMoistureSat(4),p%SoilMoistureWilt(4),p%SoilMoistureFieldCap(4), &
   p%SoilExpCoeffB(4),p%SoilWatConductivitySat(4),p%SoilWatDiffusivitySat(4))
 do
    read(*,*,iostat=status) run,rate,wet,z,sat,wilt,fc,ks,diff,b,ax,bx,xx,bv,bd,bbv,fs,kref,dkref
    if(status<0) exit
    if(status/=0) error stop 'Invalid case'
    p%SoilMoistureSat=sat
    p%SoilMoistureWilt=wilt
    p%SoilMoistureFieldCap=fc
    p%SoilWatConductivitySat=ks
    p%SoilWatDiffusivitySat=diff
    p%SoilExpCoeffB=b
    p%SoilSfcSatFracMax=fs
    p%SoilInfilMaxCoeff=kref*ks/dkref
    p%InfilFacVic=bv
    p%InfilFacDynVic=bd
    p%InfilHeteroDynVic=bbv
    p%TensionWatDistrInfl=ax
    p%TensionWatDistrShp=bx
    p%FreeWatDistrShp=xx
    s%SoilIce=0
    s%SoilIceMax=0
    s%SoilImpervFrac=0
    s%SoilMoisture=wet*sat
    s%SoilLiqWater=s%SoilMoisture
    s%WaterTableDepth=merge(-z,z,run==5)
    f%SoilSfcInflowMean=rate/3600000.0
    f%RunoffSurface=0
    f%InfilRateSfc=0
    acc=0
    select case(run)
    case(1)
      call RunoffSurfaceTopModelGrd(col)
    case(2)
      call RunoffSurfaceTopModelEqui(col)
    case(3)
      call RunoffSurfaceFreeDrain(col,dt)
    case(4)
      call RunoffSurfaceBATS(col)
    case(5)
      call RunoffSurfaceTopModelMMF(col)
    case(6)
      call RunoffSurfaceVIC(col,dt)
    case(7)
      call RunoffSurfaceXinAnJiang(col,dt)
    case(8)
      call RunoffSurfaceDynamicVic(col,dt,acc)
    end select
    write(*,'(2(ES18.10,1X))') f%RunoffSurface*3600000.0, f%InfilRateSfc*3600000.0
 end do
 end associate
end program
